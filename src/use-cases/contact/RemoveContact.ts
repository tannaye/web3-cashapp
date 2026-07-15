import { Logger } from "@domain/types/Common";
import { ContactRepositoryInterface } from "@domain/interfaces/repositories/ContactRepositoryInterface";
import NotFoundError from "@domain/errors/NotFoundError";

export interface RemoveContactRequest {
    owner_id: string;
    contact_id: string;
}

export class RemoveContact {
    constructor(
        private readonly logger: Logger,
        private readonly contactRepo: ContactRepositoryInterface,
    ) {}

    async execute(data: RemoveContactRequest): Promise<void> {
        this.logger.debug("Remove Contact Use Case");

        const removed = await this.contactRepo.removeContact(data.contact_id, data.owner_id);
        if (!removed) throw new NotFoundError("Contact not found");
    }
}
