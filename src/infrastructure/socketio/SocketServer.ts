import { Server as HttpServer } from "http";
import { Server, Socket } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import { Logger } from "@domain/types/Common";
import { RedisConnection } from "@infra/redis/client";
import { RealtimeEvent, realtimeEvents } from "@domain/types/RealtimeEvents";
import { RealtimeServiceInterface } from "@domain/interfaces/services/RealtimeServiceInterface";
import { ChatRepositoryInterface } from "@domain/interfaces/repositories/ChatRepositoryInterface";
import { UserRepositoryInterface } from "@domain/interfaces/repositories/UserRepositoryInterface";
import { Authenticate, AuthenticateResponse } from "@use-cases/auth/Authenticate";

const userRoom = (userId: string): string => `user:${userId}`;
const chatRoom = (chatId: string): string => `chat:${chatId}`;
const presenceKey = (userId: string): string => `presence:${userId}`;

/** Backstop TTL so a crashed instance's leaked counters self-heal. */
const PRESENCE_TTL_SECONDS = 12 * 60 * 60;

/**
 * Socket.IO server. Handshake auth reuses the HTTP Authenticate use case:
 * clients connect with `auth: { token, api_token }` — the same JWT + Redis
 * api-token pair as REST. Every socket joins its user's personal room; chat
 * rooms are joined on demand (join_chat) after a participant check.
 *
 * Presence: a user is online while they have >= 1 connected socket, counted
 * in Redis so it stays correct across instances. Events fan out through the
 * Redis adapter for the same reason.
 */
export class SocketServer implements RealtimeServiceInterface {
    private io?: Server;

    constructor(
        private readonly logger: Logger,
        private readonly authenticate: Authenticate,
        private readonly chatRepo: ChatRepositoryInterface,
        private readonly userRepo: UserRepositoryInterface,
        private readonly redis: RedisConnection,
    ) {}

    async initialize(httpServer: HttpServer): Promise<void> {
        this.io = new Server(httpServer, {
            cors: { origin: "*" },
        });

        try {
            const [pubClient, subClient] = await Promise.all([this.redis.getDuplicate(), this.redis.getDuplicate()]);
            this.io.adapter(createAdapter(pubClient, subClient));
            this.logger.info("Socket.IO Redis adapter attached");
        } catch (e) {
            this.logger.warn("Socket.IO falling back to in-memory adapter", { error: (e as Error).message });
        }

        this.io.use(async (socket, next) => {
            try {
                const { token, api_token } = (socket.handshake.auth ?? {}) as Record<string, string>;
                const user = await this.authenticate.execute({ token, api_token });
                socket.data.user = user;
                next();
            } catch (e) {
                this.logger.warn("Socket auth failed", { error: (e as Error).message });
                next(new Error("Unauthorized"));
            }
        });

        this.io.on("connection", socket => this.handleConnection(socket));
        this.logger.info("Socket.IO server initialized");
    }

    private handleConnection(socket: Socket): void {
        const user = socket.data.user as AuthenticateResponse;
        this.logger.info("Socket connected", { user: user.id, socket: socket.id });

        socket.join(userRoom(user.id));
        void this.trackConnect(user.id);

        socket.on(realtimeEvents.joinChat, async (payload: { chat_id?: string }) => {
            try {
                const chatId = payload?.chat_id;
                if (!chatId) return;
                // Only participants may join a chat's room.
                const chat = await this.chatRepo.getChatById(chatId, user.id);
                if (chat) await socket.join(chatRoom(chat.id));
            } catch (e) {
                this.logger.warn("join_chat failed", { user: user.id, error: (e as Error).message });
            }
        });

        socket.on(realtimeEvents.leaveChat, async (payload: { chat_id?: string }) => {
            if (payload?.chat_id) await socket.leave(chatRoom(payload.chat_id));
        });

        socket.on(realtimeEvents.typing, (payload: { chat_id?: string }) => {
            this.relayTyping(socket, user.id, payload?.chat_id, realtimeEvents.typing);
        });

        socket.on(realtimeEvents.stopTyping, (payload: { chat_id?: string }) => {
            this.relayTyping(socket, user.id, payload?.chat_id, realtimeEvents.stopTyping);
        });

        socket.on("disconnect", () => {
            this.logger.info("Socket disconnected", { user: user.id, socket: socket.id });
            void this.trackDisconnect(user.id);
        });
    }

    /** Redis-counted connections: the first socket flips the user online. */
    private async trackConnect(userId: string): Promise<void> {
        try {
            const client = await this.redis.getClient();
            const count = await client.incr(presenceKey(userId));
            await client.expire(presenceKey(userId), PRESENCE_TTL_SECONDS);
            if (count === 1) await this.setPresence(userId, true);
        } catch (e) {
            this.logger.error("Presence tracking failed", { user: userId, error: (e as Error).message });
        }
    }

    /** The last socket disconnecting flips the user offline. */
    private async trackDisconnect(userId: string): Promise<void> {
        try {
            const client = await this.redis.getClient();
            const count = await client.decr(presenceKey(userId));
            if (count <= 0) {
                await client.del(presenceKey(userId));
                await this.setPresence(userId, false);
            }
        } catch (e) {
            this.logger.error("Presence tracking failed", { user: userId, error: (e as Error).message });
        }
    }

    /** Typing indicators relay only within rooms the sender has actually joined. */
    private relayTyping(socket: Socket, userId: string, chatId: string | undefined, event: RealtimeEvent): void {
        if (!chatId || !socket.rooms.has(chatRoom(chatId))) return;
        socket.to(chatRoom(chatId)).emit(event, { chat_id: chatId, user_id: userId });
    }

    private async setPresence(userId: string, online: boolean): Promise<void> {
        try {
            const lastSeen = new Date();
            await this.userRepo.editUser(userId, { is_online: online, last_seen: lastSeen });
            this.broadcast(realtimeEvents.presenceUpdated, {
                user_id: userId,
                is_online: online,
                last_seen: lastSeen,
            });
        } catch (e) {
            this.logger.error("Presence update failed", { user: userId, error: (e as Error).message });
        }
    }

    // ---- RealtimeServiceInterface ----

    emitToUser(userId: string, event: RealtimeEvent, payload: Record<string, any>): void {
        this.emitToUsers([userId], event, payload);
    }

    emitToUsers(userIds: string[], event: RealtimeEvent, payload: Record<string, any>): void {
        try {
            if (!this.io || userIds.length === 0) return;
            let target = this.io.to(userRoom(userIds[0]));
            for (const id of userIds.slice(1)) target = target.to(userRoom(id));
            target.emit(event, payload);
        } catch (e) {
            this.logger.warn("Realtime emit failed", { event, error: (e as Error).message });
        }
    }

    emitToChat(chatId: string, userIds: string[], event: RealtimeEvent, payload: Record<string, any>): void {
        try {
            if (!this.io) return;
            // Chained rooms are deduped per socket by Socket.IO.
            let target = this.io.to(chatRoom(chatId));
            for (const id of userIds) target = target.to(userRoom(id));
            target.emit(event, payload);
        } catch (e) {
            this.logger.warn("Realtime emit failed", { event, error: (e as Error).message });
        }
    }

    broadcast(event: RealtimeEvent, payload: Record<string, any>): void {
        try {
            this.io?.emit(event, payload);
        } catch (e) {
            this.logger.warn("Realtime broadcast failed", { event, error: (e as Error).message });
        }
    }
}
