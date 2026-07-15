import { Logger } from "@domain/types/Common";
import { UserRepositoryInterface } from "@domain/interfaces/repositories/UserRepositoryInterface";

export interface RemoveDeviceRequest {
    user_id: string;
    token: string;
}

export class RemoveDevice {
    constructor(
        private readonly logger: Logger,
        private readonly userRepo: UserRepositoryInterface,
    ) {}

    async execute(data: RemoveDeviceRequest): Promise<void> {
        this.logger.debug("Remove Device Use Case");
        await this.userRepo.removeDeviceToken(data.user_id, data.token);
    }
}
