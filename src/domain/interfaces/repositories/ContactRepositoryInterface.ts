import { Contact } from "@domain/entities/Contact";
import { PaginatedResult, RepoOptions } from "@domain/types/Common";

export type ContactListFilter = "all" | "favorites" | "recent" | "blocked";

export interface AddContactResult {
    contact: Contact;
    /** True when an active (non-deleted) contact row already existed. */
    existed: boolean;
}

export interface ContactRepositoryInterface {
    /** Creates the contact row, restoring a previously removed one if present. */
    addContact(ownerId: string, contactUserId: string): Promise<AddContactResult>;
    getContactById(id: string, ownerId: string, options?: RepoOptions): Promise<Contact | null>;
    getContactByUsers(ownerId: string, contactUserId: string, options?: RepoOptions): Promise<Contact | null>;
    editContact(id: string, ownerId: string, data: Partial<Contact>, options?: RepoOptions): Promise<Contact | null>;
    removeContact(id: string, ownerId: string): Promise<Contact | null>;
    listContacts(ownerId: string, filter: ContactListFilter, options?: RepoOptions): Promise<PaginatedResult<Contact>>;
    /** Sets or clears the block flag; creates the row when blocking a non-contact. */
    setBlocked(ownerId: string, targetUserId: string, blocked: boolean): Promise<Contact | null>;
    /** True when `ownerId` has blocked `targetUserId`. */
    isBlocked(ownerId: string, targetUserId: string): Promise<boolean>;
    /** Stamps `last_interaction_at` so the pair surfaces in "recent" (used by chat/payments). */
    touchInteraction(ownerId: string, contactUserId: string): Promise<void>;
}
