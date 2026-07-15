import { Logger } from "@domain/types/Common";
import { NotificationRepositoryInterface } from "@domain/interfaces/repositories/NotificationRepositoryInterface";

export interface MarkNotificationsReadRequest {
    user_id: string;
    /** Specific notification ids; omitted = mark all as read. */
    ids?: string[];
}

export interface MarkNotificationsReadResponse {
    read: number;
}

export class MarkNotificationsRead {
    constructor(
        private readonly logger: Logger,
        private readonly notificationRepo: NotificationRepositoryInterface,
    ) {}

    async execute(data: MarkNotificationsReadRequest): Promise<MarkNotificationsReadResponse> {
        this.logger.debug("Mark Notifications Read Use Case");

        const read = await this.notificationRepo.markRead(data.user_id, data.ids);
        return { read };
    }
}
