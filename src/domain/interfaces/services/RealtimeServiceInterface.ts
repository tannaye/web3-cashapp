import { RealtimeEvent } from "@domain/types/RealtimeEvents";

/**
 * Port for pushing realtime events to connected clients. Implementations must
 * swallow their own errors — a realtime delivery failure must never fail the
 * business flow that triggered it.
 */
export interface RealtimeServiceInterface {
    /** Emits to every socket the user has connected. */
    emitToUser(userId: string, event: RealtimeEvent, payload: Record<string, any>): void;
    emitToUsers(userIds: string[], event: RealtimeEvent, payload: Record<string, any>): void;
    /**
     * Emits to the chat's room AND the given users' personal rooms (deduped) —
     * reaches both open conversations and chat-list screens.
     */
    emitToChat(chatId: string, userIds: string[], event: RealtimeEvent, payload: Record<string, any>): void;
    /** Emits to every connected socket (presence fan-out). */
    broadcast(event: RealtimeEvent, payload: Record<string, any>): void;
}
