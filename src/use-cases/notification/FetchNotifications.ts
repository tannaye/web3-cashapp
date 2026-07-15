import { Logger, PaginatedResult } from "@domain/types/Common";
import { NotificationRepositoryInterface } from "@domain/interfaces/repositories/NotificationRepositoryInterface";
import { Notification } from "@domain/entities/Notification";

export interface FetchNotificationsRequest {
    user_id: string;
    unread?: boolean;
    page?: number;
    limit?: number;
}

export interface FetchNotificationsResponse {
    notifications: PaginatedResult<Notification>;
    unread: number;
}

export class FetchNotifications {
    constructor(
        private readonly logger: Logger,
        private readonly notificationRepo: NotificationRepositoryInterface,
    ) {}

    async execute(data: FetchNotificationsRequest): Promise<FetchNotificationsResponse> {
        this.logger.debug("Fetch Notifications Use Case");

        const [notifications, unread] = await Promise.all([
            this.notificationRepo.listNotifications(data.user_id, data.unread ?? false, {
                pagination: { page: data.page || 1, limit: data.limit || 20 },
            }),
            this.notificationRepo.countUnread(data.user_id),
        ]);

        return { notifications, unread };
    }
}
