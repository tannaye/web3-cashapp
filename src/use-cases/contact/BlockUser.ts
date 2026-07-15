import { Logger } from "@domain/types/Common";
import { ContactRepositoryInterface } from "@domain/interfaces/repositories/ContactRepositoryInterface";
import { UserRepositoryInterface } from "@domain/interfaces/repositories/UserRepositoryInterface";
import { Contact } from "@domain/entities/Contact";
import BadRequestError from "@domain/errors/BadRequestError";
import NotFoundError from "@domain/errors/NotFoundError";

export interface BlockUserRequest {
    owner_id: string;
    user_id: string;
    blocked: boolean;
}

/**
 * Blocks or unblocks another user. Blocking a stranger creates the contact row
 * with `is_blocked: true` so downstream features (chat, payments) have a single
 * place to check.
 */
export class BlockUser {
    constructor(
        private readonly logger: Logger,
        private readonly contactRepo: ContactRepositoryInterface,
        private readonly userRepo: UserRepositoryInterface,
    ) {}

    async execute(data: BlockUserRequest): Promise<Contact> {
        this.logger.debug("Block User Use Case");

        if (data.owner_id === data.user_id) throw new BadRequestError("You cannot block yourself");

        const target = await this.userRepo.getUserById(data.user_id);
        if (!target) throw new NotFoundError("User not found");

        const contact = await this.contactRepo.setBlocked(data.owner_id, data.user_id, data.blocked);
        if (!contact) throw new NotFoundError("User is not blocked");

        return contact;
    }
}
