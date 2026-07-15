import { Logger } from "@domain/types/Common";
import { FetchNotifications, FetchNotificationsResponse } from "@use-cases/notification/FetchNotifications";
import { MarkNotificationsRead, MarkNotificationsReadResponse } from "@use-cases/notification/MarkNotificationsRead";
import { HttpRequest } from "@adapters/controllers/interfaces/HttpRequest";
import { HttpResponse } from "@adapters/controllers/interfaces/HttpResponse";
import { AuthenticateResponse } from "@use-cases/auth/Authenticate";
import { handleError, success, badRequest } from "@adapters/controllers/helpers/http";
import { NotificationValidator } from "@adapters/validators/NotificationValidator";

export class NotificationController {
    constructor(
        private readonly logger: Logger,
        private readonly fetchNotificationsUseCase: FetchNotifications,
        private readonly markNotificationsReadUseCase: MarkNotificationsRead,
    ) {}

    /**
     * Lists the caller's notifications, newest first, with the unread total.
     *
     * @param req - Query params: `unread` (true = unread only), `page`, `limit`
     * @returns 200 with `{ notifications: PaginatedResult<Notification>, unread: number }`
     */
    async fetchNotifications(
        req: HttpRequest<
            undefined,
            undefined,
            undefined,
            { unread?: string; page?: string; limit?: string },
            AuthenticateResponse
        >,
    ): Promise<HttpResponse<FetchNotificationsResponse | Error>> {
        try {
            const error = NotificationValidator.validateList(req.query);
            if (error) return badRequest(error);

            const result = await this.fetchNotificationsUseCase.execute({
                user_id: req.user!.id,
                unread: req.query?.unread === "true" ? true : undefined,
                page: req.query?.page ? Number(req.query.page) : undefined,
                limit: req.query?.limit ? Number(req.query.limit) : undefined,
            });

            return success(result);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Marks notifications as read — specific `ids`, or all when the body is empty.
     *
     * @param req - Optional body `{ ids: string[] }`
     * @returns 200 with `{ read: number }`
     */
    async markNotificationsRead(
        req: HttpRequest<{ ids?: string[] }, undefined, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<MarkNotificationsReadResponse | Error>> {
        try {
            const error = NotificationValidator.validateMarkRead(req.body);
            if (error) return badRequest(error);

            const result = await this.markNotificationsReadUseCase.execute({
                user_id: req.user!.id,
                ids: req.body?.ids,
            });

            return success(result);
        } catch (e) {
            return handleError(e);
        }
    }
}
