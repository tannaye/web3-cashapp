import { Logger } from "@domain/types/Common";
import { UserRepositoryInterface } from "@domain/interfaces/repositories/UserRepositoryInterface";
import { User } from "@domain/entities/User";
import NotFoundError from "@domain/errors/NotFoundError";

export interface FetchProfileRequest {
    id: string;
}

export class FetchProfile {
    constructor(
        private readonly logger: Logger,
        private readonly userRepo: UserRepositoryInterface,
    ) {}

    async execute(data: FetchProfileRequest): Promise<User> {
        this.logger.debug("Fetch Profile Use Case");

        const user = await this.userRepo.getUserById(data.id);
        if (!user) throw new NotFoundError("User not found");
        return user;
    }
}
