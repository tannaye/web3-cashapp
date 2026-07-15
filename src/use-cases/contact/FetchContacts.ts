import { Logger, PaginatedResult } from "@domain/types/Common";
import {
    ContactListFilter,
    ContactRepositoryInterface,
} from "@domain/interfaces/repositories/ContactRepositoryInterface";
import { Contact } from "@domain/entities/Contact";

export interface FetchContactsRequest {
    owner_id: string;
    filter?: ContactListFilter;
    page?: number;
    limit?: number;
}

export class FetchContacts {
    constructor(
        private readonly logger: Logger,
        private readonly contactRepo: ContactRepositoryInterface,
    ) {}

    async execute(data: FetchContactsRequest): Promise<PaginatedResult<Contact>> {
        this.logger.debug("Fetch Contacts Use Case");

        return this.contactRepo.listContacts(data.owner_id, data.filter || "all", {
            pagination: { page: data.page || 1, limit: data.limit || 20 },
        });
    }
}
