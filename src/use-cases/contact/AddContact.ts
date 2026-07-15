import { Logger } from "@domain/types/Common";
import { ContactRepositoryInterface } from "@domain/interfaces/repositories/ContactRepositoryInterface";
import { UserRepositoryInterface } from "@domain/interfaces/repositories/UserRepositoryInterface";
import { Contact } from "@domain/entities/Contact";
import BadRequestError from "@domain/errors/BadRequestError";
import NotFoundError from "@domain/errors/NotFoundError";
import ConflictError from "@domain/errors/ConflictError";

export interface AddContactRequest {
    owner_id: string;
    user_id: string;
}

export class AddContact {
    constructor(
        private readonly logger: Logger,
        private readonly contactRepo: ContactRepositoryInterface,
        private readonly userRepo: UserRepositoryInterface,
    ) {}

    async execute(data: AddContactRequest): Promise<Contact> {
        this.logger.debug("Add Contact Use Case");

        if (data.owner_id === data.user_id) throw new BadRequestError("You cannot add yourself as a contact");

        const target = await this.userRepo.getUserById(data.user_id);
        if (!target) throw new NotFoundError("User not found");

        const existing = await this.contactRepo.getContactByUsers(data.owner_id, data.user_id);
        if (existing?.is_blocked) throw new BadRequestError("Unblock this user first");

        const { contact, existed } = await this.contactRepo.addContact(data.owner_id, data.user_id);
        if (existed) throw new ConflictError("User is already in your contacts");

        return contact;
    }
}
