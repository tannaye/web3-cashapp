import { Logger } from "@domain/types/Common";
import { UserRepositoryInterface } from "@domain/interfaces/repositories/UserRepositoryInterface";

export interface RegisterDeviceRequest {
    user_id: string;
    token: string;
}

export class RegisterDevice {
    constructor(
        private readonly logger: Logger,
        private readonly userRepo: UserRepositoryInterface,
    ) {}

    async execute(data: RegisterDeviceRequest): Promise<void> {
        this.logger.debug("Register Device Use Case");
        await this.userRepo.addDeviceToken(data.user_id, data.token);
    }
}
