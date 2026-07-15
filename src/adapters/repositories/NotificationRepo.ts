import BaseRepository from "@adapters/repositories/BaseRepo";
import NotificationModel, { NotificationDocument } from "@infra/mongodb/models/Notification";
import { NotificationRepositoryInterface } from "@domain/interfaces/repositories/NotificationRepositoryInterface";
import { Notification, NotificationProps } from "@domain/entities/Notification";
import { Logger, PaginatedResult, RepoOptions } from "@domain/types/Common";
import { projectQuery, stringToObjectId, stringToObjectIds } from "@adapters/repositories/Utils";

export class NotificationRepo extends BaseRepository<NotificationDocument> implements NotificationRepositoryInterface {
    constructor(private readonly logger: Logger) {
        super(NotificationModel);
    }

    async createNotification(data: Omit<NotificationProps, "id" | "created_at" | "updated_at">): Promise<Notification> {
        const created = await this.create({ ...data, user: stringToObjectId(data.user) });
        return new Notification(created as any);
    }

    async listNotifications(
        userId: string,
        unreadOnly: boolean,
        options?: RepoOptions,
    ): Promise<PaginatedResult<Notification>> {
        options = options ?? {};

        const match: Record<string, any> = { deleted: false, user: stringToObjectId(userId) };
        if (unreadOnly) match.read = false;

        options.projection = projectQuery(
            "id",
            "user",
            "type",
            "title",
            "body",
            "data",
            "read",
            "read_at",
            "created_at",
        );
        if (!options.sort) options.sort = { created_at: -1 };

        const result = await this.paginate([{ $match: match }], [], options);
        return {
            ...result,
            data: result.data.map(n => new Notification(n as any)),
        } as unknown as PaginatedResult<Notification>;
    }

    async markRead(userId: string, ids?: string[]): Promise<number> {
        const query: Record<string, any> = { user: stringToObjectId(userId), read: false, deleted: false };
        if (ids?.length) query._id = { $in: stringToObjectIds(ids) };

        const res = await this.getModel().updateMany(query, { $set: { read: true, read_at: new Date() } });
        return res.modifiedCount;
    }

    async countUnread(userId: string): Promise<number> {
        return this.count({ user: stringToObjectId(userId), read: false });
    }
}
