import { Logger } from "@domain/types/Common";
import { UserRepositoryInterface } from "@domain/interfaces/repositories/UserRepositoryInterface";
import { User, UserProps } from "@domain/entities/User";
import NotFoundError from "@domain/errors/NotFoundError";
import ConflictError from "@domain/errors/ConflictError";

export interface EditProfileRequest {
    id: string;
    data: {
        username?: string;
        display_name?: string;
        avatar?: string;
        bio?: string;
    };
}

export class EditProfile {
    constructor(
        private readonly logger: Logger,
        private readonly userRepo: UserRepositoryInterface,
    ) {}

    async execute(request: EditProfileRequest): Promise<User> {
        this.logger.debug("Edit Profile Use Case");

        const update: Partial<UserProps> = { ...request.data };

        if (update.username) {
            update.username = update.username.toLowerCase();

            const existing = await this.userRepo.getUserByUsername(update.username);
            if (existing && existing.id !== request.id) {
                throw new ConflictError("Username is already taken");
            }
        }

        const user = await this.userRepo.editUser(request.id, update);
        if (!user) throw new NotFoundError("User not found");
        return user;
    }
}
