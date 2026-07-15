import { Logger } from "@domain/types/Common";
import { UserRepositoryInterface } from "@domain/interfaces/repositories/UserRepositoryInterface";
import { PublicUser, toPublicUser } from "@use-cases/user/PublicUser";
import NotFoundError from "@domain/errors/NotFoundError";

export interface FetchUserByUsernameRequest {
    username: string;
}

export class FetchUserByUsername {
    constructor(
        private readonly logger: Logger,
        private readonly userRepo: UserRepositoryInterface,
    ) {}

    async execute(data: FetchUserByUsernameRequest): Promise<PublicUser> {
        this.logger.debug("Fetch User By Username Use Case");

        const user = await this.userRepo.getUserByUsername(data.username.toLowerCase());
        if (!user) throw new NotFoundError("User not found");
        return toPublicUser(user);
    }
}
