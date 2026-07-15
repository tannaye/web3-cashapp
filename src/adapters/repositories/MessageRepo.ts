import { PipelineStage } from "mongoose";
import BaseRepository from "@adapters/repositories/BaseRepo";
import MessageModel, { MessageDocument } from "@infra/mongodb/models/Message";
import {
    ListMessagesFilter,
    MessageRepositoryInterface,
} from "@domain/interfaces/repositories/MessageRepositoryInterface";
import { Message, MessageProps } from "@domain/entities/Message";
import { Logger, PaginatedResult, RepoOptions } from "@domain/types/Common";
import { lookup, projectQuery, searchPipeline, stringToObjectId, unwind } from "@adapters/repositories/Utils";

const REPLY_TO_FIELDS = ["-_id", "id", "sender", "type", "text", "created_at", "deleted_for_everyone"];

const PAYMENT_REQUEST_FIELDS = [
    "-_id",
    "id",
    "requester",
    "payer",
    "amount",
    "token",
    "note",
    "status",
    "expires_at",
    "transaction",
    "paid_at",
    "created_at",
];

const TRANSACTION_FIELDS = [
    "-_id",
    "id",
    "signature",
    "sender",
    "receiver",
    "token",
    "amount",
    "status",
    "explorer_url",
    "block_time",
    "created_at",
];

export class MessageRepo extends BaseRepository<MessageDocument> implements MessageRepositoryInterface {
    constructor(private readonly logger: Logger) {
        super(MessageModel);
    }

    async createMessage(
        data: Omit<MessageProps, "id" | "created_at" | "updated_at" | "reply_to_message">,
    ): Promise<Message> {
        const created = await this.create({
            ...data,
            chat: stringToObjectId(data.chat),
            sender: stringToObjectId(data.sender),
            reply_to: data.reply_to ? stringToObjectId(data.reply_to) : null,
            payment_request: data.payment_request ? stringToObjectId(data.payment_request) : null,
            transaction: data.transaction ? stringToObjectId(data.transaction) : null,
        });
        return new Message(created as any);
    }

    async getMessageById(id: string, options?: RepoOptions): Promise<Message | null> {
        const message = await this.findById(id, options);
        return message ? new Message(message as any) : null;
    }

    async editMessage(id: string, data: Partial<MessageProps>, options?: RepoOptions): Promise<Message | null> {
        const message = await this.findOneAndUpdate({ id }, data as Record<string, any>, options);
        return message ? new Message(message as any) : null;
    }

    async listMessages(
        chatId: string,
        viewerId: string,
        filter: ListMessagesFilter,
        options?: RepoOptions,
    ): Promise<PaginatedResult<Message>> {
        options = options ?? {};

        const match: Record<string, any> = {
            deleted: false,
            chat: stringToObjectId(chatId),
            deleted_for: { $ne: stringToObjectId(viewerId) },
        };
        if (filter.pinned) match.pinned = true;
        // Tombstones stay in the normal list (clients render "message deleted")
        // but never surface in search results.
        if (filter.search) match.deleted_for_everyone = false;

        const prevPipeline: PipelineStage[] = [{ $match: match }, ...searchPipeline(filter.search || "", "text")];

        options.projection = projectQuery(
            "id",
            "chat",
            "sender",
            "type",
            "text",
            "reply_to",
            "reactions",
            "read_at",
            "edited_at",
            "deleted_for_everyone",
            "pinned",
            "pinned_at",
            "payment_request",
            "transaction",
            "created_at",
            "updated_at",
        );
        if (!options.sort) options.sort = { created_at: -1 };

        // Join the quoted message and payment card data after pagination (inside the facet).
        const facetPipeline: PipelineStage.FacetPipelineStage[] = [
            lookup({
                lk: "reply_to",
                fk: "_id",
                as: "reply_to_message",
                coll: "messages",
                projection: REPLY_TO_FIELDS,
            }),
            unwind("reply_to_message"),
            lookup({
                lk: "payment_request",
                fk: "_id",
                as: "payment_request_data",
                coll: "paymentrequests",
                projection: PAYMENT_REQUEST_FIELDS,
            }),
            unwind("payment_request_data"),
            lookup({
                lk: "transaction",
                fk: "_id",
                as: "transaction_data",
                coll: "transactions",
                projection: TRANSACTION_FIELDS,
            }),
            unwind("transaction_data"),
        ];

        const result = await this.paginate(prevPipeline, facetPipeline, options);
        return { ...result, data: result.data.map(m => new Message(m as any)) } as unknown as PaginatedResult<Message>;
    }

    async markRead(chatId: string, readerId: string): Promise<number> {
        const res = await this.getModel().updateMany(
            {
                chat: stringToObjectId(chatId),
                sender: { $ne: stringToObjectId(readerId) },
                read_at: null,
                deleted: false,
            },
            { $set: { read_at: new Date() } },
        );
        return res.modifiedCount;
    }

    async setReaction(messageId: string, userId: string, emoji: string): Promise<Message | null> {
        const _id = stringToObjectId(messageId);
        const user = stringToObjectId(userId);

        // One reaction per user: drop any existing one, then add the new one.
        await this.getModel().updateOne({ _id, deleted: false }, { $pull: { reactions: { user } } });
        const updated = await this.getModel().findOneAndUpdate(
            { _id, deleted: false },
            { $push: { reactions: { user, emoji } } },
            { new: true },
        );
        return updated ? new Message(updated.toObject({ virtuals: true }) as any) : null;
    }

    async removeReaction(messageId: string, userId: string): Promise<Message | null> {
        const updated = await this.getModel().findOneAndUpdate(
            { _id: stringToObjectId(messageId), deleted: false },
            { $pull: { reactions: { user: stringToObjectId(userId) } } },
            { new: true },
        );
        return updated ? new Message(updated.toObject({ virtuals: true }) as any) : null;
    }

    async deleteForUser(messageId: string, userId: string): Promise<Message | null> {
        const updated = await this.getModel().findOneAndUpdate(
            { _id: stringToObjectId(messageId), deleted: false },
            { $addToSet: { deleted_for: stringToObjectId(userId) } },
            { new: true },
        );
        return updated ? new Message(updated.toObject({ virtuals: true }) as any) : null;
    }
}
