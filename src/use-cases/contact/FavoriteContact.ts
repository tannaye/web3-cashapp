import { Logger } from "@domain/types/Common";
import { ContactRepositoryInterface } from "@domain/interfaces/repositories/ContactRepositoryInterface";
import { Contact } from "@domain/entities/Contact";
import NotFoundError from "@domain/errors/NotFoundError";

export interface FavoriteContactRequest {
    owner_id: string;
    contact_id: string;
    /** Explicit target state; omitted = toggle the current value. */
    favorite?: boolean;
}

export class FavoriteContact {
    constructor(
        private readonly logger: Logger,
        private readonly contactRepo: ContactRepositoryInterface,
    ) {}

    async execute(data: FavoriteContactRequest): Promise<Contact> {
        this.logger.debug("Favorite Contact Use Case");

        const contact = await this.contactRepo.getContactById(data.contact_id, data.owner_id);
        if (!contact) throw new NotFoundError("Contact not found");

        const target = data.favorite ?? !contact.is_favorite;
        const updated = await this.contactRepo.editContact(data.contact_id, data.owner_id, {
            is_favorite: target,
        } as Partial<Contact>);
        if (!updated) throw new NotFoundError("Contact not found");

        return updated;
    }
}
