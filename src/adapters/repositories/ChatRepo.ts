import { PipelineStage } from "mongoose";
import BaseRepository from "@adapters/repositories/BaseRepo";
import ChatModel, { ChatDocument } from "@infra/mongodb/models/Chat";
import { ChatRepositoryInterface, CreateChatResult } from "@domain/interfaces/repositories/ChatRepositoryInterface";
import { Chat, LastMessageSnapshot } from "@domain/entities/Chat";
import { Logger, PaginatedResult, RepoOptions } from "@domain/types/Common";
import { lookup, projectQuery, stringToObjectId, unwind } from "@adapters/repositories/Utils";

const OTHER_USER_FIELDS = [
    "-_id",
    "id",
    "username",
    "display_name",
    "wallet_address",
    "avatar",
    "bio",
    "is_online",
    "last_seen",
];

/** Sorted "<idA>:<idB>" — deterministic unique key for a participant pair. */
const pairKey = (a: string, b: string): string => [a, b].sort().join(":");

export class ChatRepo extends BaseRepository<ChatDocument> implements ChatRepositoryInterface {
    constructor(private readonly logger: Logger) {
        super(ChatModel);
    }

    async createChat(userAId: string, userBId: string): Promise<CreateChatResult> {
        const key = pairKey(userAId, userBId);

        const existing = await this.findOne({ pair_key: key });
        if (existing) return { chat: new Chat(existing as any), existed: true };

        try {
            const created = await this.create({
                participants: [userAId, userBId].sort().map(stringToObjectId),
                pair_key: key,
                unread_counts: {},
            });
            return { chat: new Chat(created as any), existed: false };
        } catch (e) {
            // Duplicate key: a concurrent request created the chat first — return it.
            if ((e as any)?.code === 11000) {
                const chat = await this.findOne({ pair_key: key });
                if (chat) return { chat: new Chat(chat as any), existed: true };
            }
            throw e;
        }
    }

    async getChatById(id: string, userId: string, options?: RepoOptions): Promise<Chat | null> {
        const chat = await this.findById(id, { ...options, filter: { participants: stringToObjectId(userId) } });
        return chat ? new Chat(chat as any) : null;
    }

    async getChatByUsers(userAId: string, userBId: string, options?: RepoOptions): Promise<Chat | null> {
        const chat = await this.findOne({ pair_key: pairKey(userAId, userBId) }, options);
        return chat ? new Chat(chat as any) : null;
    }

    async listChats(userId: string, options?: RepoOptions): Promise<PaginatedResult<Chat>> {
        options = options ?? {};
        const viewer = stringToObjectId(userId);

        const prevPipeline: PipelineStage[] = [
            { $match: { deleted: false, participants: viewer } },
            {
                $addFields: {
                    other: {
                        $arrayElemAt: [
                            { $filter: { input: "$participants", as: "p", cond: { $ne: ["$$p", viewer] } } },
                            0,
                        ],
                    },
                    unread_count: { $ifNull: [`$unread_counts.${userId}`, 0] },
                },
            },
        ];

        options.projection = projectQuery(
            "id",
            "participants",
            "other",
            "last_message",
            "last_message_at",
            "unread_count",
            "created_at",
            "updated_at",
        );
        if (!options.sort) options.sort = { last_message_at: -1, created_at: -1 };

        // Join the other participant's public profile after pagination (inside the facet).
        const facetPipeline: PipelineStage.FacetPipelineStage[] = [
            lookup({ lk: "other", fk: "_id", as: "other_user", coll: "users", projection: OTHER_USER_FIELDS }),
            unwind("other_user"),
        ];

        const result = await this.paginate(prevPipeline, facetPipeline, options);
        return { ...result, data: result.data.map(c => new Chat(c as any)) } as unknown as PaginatedResult<Chat>;
    }

    async setLastMessage(chatId: string, snapshot: LastMessageSnapshot, unreadForUserId: string): Promise<void> {
        await this.getModel().updateOne(
            { _id: stringToObjectId(chatId), deleted: false },
            {
                $set: { last_message: snapshot, last_message_at: snapshot.created_at },
                $inc: { [`unread_counts.${unreadForUserId}`]: 1 },
            },
        );
    }

    async resetUnread(chatId: string, userId: string): Promise<void> {
        await this.getModel().updateOne(
            { _id: stringToObjectId(chatId), deleted: false },
            { $set: { [`unread_counts.${userId}`]: 0 } },
        );
    }

    async updateLastMessageSnapshot(chatId: string, snapshot: LastMessageSnapshot): Promise<void> {
        await this.getModel().updateOne(
            { _id: stringToObjectId(chatId), deleted: false, "last_message.id": snapshot.id },
            { $set: { last_message: snapshot } },
        );
    }
}
