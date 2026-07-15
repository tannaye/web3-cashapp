import { Notification, NotificationProps } from "@domain/entities/Notification";
import { PaginatedResult, RepoOptions } from "@domain/types/Common";

export interface NotificationRepositoryInterface {
    createNotification(data: Omit<NotificationProps, "id" | "created_at" | "updated_at">): Promise<Notification>;
    listNotifications(
        userId: string,
        unreadOnly: boolean,
        options?: RepoOptions,
    ): Promise<PaginatedResult<Notification>>;
    /** Marks the given notifications (or all of the user's) as read; returns how many changed. */
    markRead(userId: string, ids?: string[]): Promise<number>;
    countUnread(userId: string): Promise<number>;
}
