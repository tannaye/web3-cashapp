import { Logger } from "@domain/types/Common";
import { RegisterDevice } from "@use-cases/device/RegisterDevice";
import { RemoveDevice } from "@use-cases/device/RemoveDevice";
import { HttpRequest } from "@adapters/controllers/interfaces/HttpRequest";
import { HttpResponse } from "@adapters/controllers/interfaces/HttpResponse";
import { AuthenticateResponse } from "@use-cases/auth/Authenticate";
import { handleError, noContent, badRequest } from "@adapters/controllers/helpers/http";
import { DeviceValidator } from "@adapters/validators/DeviceValidator";

export class DeviceController {
    constructor(
        private readonly logger: Logger,
        private readonly registerDeviceUseCase: RegisterDevice,
        private readonly removeDeviceUseCase: RemoveDevice,
    ) {}

    /**
     * Registers a push token for the caller's device (idempotent).
     *
     * @param req - Body must contain `token` (FCM/APNs push token)
     * @returns 204 No Content
     */
    async registerDevice(
        req: HttpRequest<{ token: string }, undefined, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<undefined | Error>> {
        try {
            const error = DeviceValidator.validateRegister(req.body);
            if (error) return badRequest(error);

            await this.registerDeviceUseCase.execute({ user_id: req.user!.id, token: req.body!.token });
            return noContent();
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Unregisters a push token (e.g. on logout from a device).
     *
     * @param req - Route param `id` is the URL-encoded push token
     * @returns 204 No Content
     */
    async removeDevice(
        req: HttpRequest<undefined, { id: string }, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<undefined | Error>> {
        try {
            const error = DeviceValidator.validateRemove(req.params);
            if (error) return badRequest(error);

            await this.removeDeviceUseCase.execute({ user_id: req.user!.id, token: req.params!.id });
            return noContent();
        } catch (e) {
            return handleError(e);
        }
    }
}
