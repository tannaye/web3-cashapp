import { Logger } from "@domain/types/Common";
import { NotificationRepositoryInterface } from "@domain/interfaces/repositories/NotificationRepositoryInterface";
import { UserRepositoryInterface } from "@domain/interfaces/repositories/UserRepositoryInterface";
import { PushServiceInterface } from "@domain/interfaces/services/PushServiceInterface";
import { Notification, notificationType } from "@domain/entities/Notification";

export interface CreateNotificationRequest {
    user_id: string;
    type: notificationType;
    title: string;
    body: string;
    data?: Record<string, any>;
}

/**
 * Persists an in-app notification and fans it out to the recipient's devices.
 * Close collaborator of messaging/payment use-cases — not HTTP-exposed.
 * Push failures are logged, never propagated: notifications must not break
 * the flow that triggered them.
 */
export class CreateNotification {
    constructor(
        private readonly logger: Logger,
        private readonly notificationRepo: NotificationRepositoryInterface,
        private readonly userRepo: UserRepositoryInterface,
        private readonly push: PushServiceInterface,
    ) {}

    async execute(data: CreateNotificationRequest): Promise<Notification> {
        this.logger.debug("Create Notification Use Case");

        const notification = await this.notificationRepo.createNotification({
            user: data.user_id,
            type: data.type,
            title: data.title,
            body: data.body,
            data: data.data ?? {},
            read: false,
        });

        try {
            const recipient = await this.userRepo.getUserById(data.user_id);
            if (recipient && recipient.device_tokens.length > 0) {
                await this.push.sendPush({
                    tokens: recipient.device_tokens,
                    title: data.title,
                    body: data.body,
                    data: { ...data.data, notification_id: notification.id, type: data.type },
                });
            }
        } catch (e) {
            this.logger.warn("Push delivery failed", { user: data.user_id, error: (e as Error).message });
        }

        return notification;
    }
}
