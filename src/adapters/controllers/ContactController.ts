import { Logger, PaginatedResult } from "@domain/types/Common";
import { Contact } from "@domain/entities/Contact";
import { ContactListFilter } from "@domain/interfaces/repositories/ContactRepositoryInterface";
import { FetchContacts } from "@use-cases/contact/FetchContacts";
import { AddContact } from "@use-cases/contact/AddContact";
import { RemoveContact } from "@use-cases/contact/RemoveContact";
import { FavoriteContact } from "@use-cases/contact/FavoriteContact";
import { BlockUser } from "@use-cases/contact/BlockUser";
import { HttpRequest } from "@adapters/controllers/interfaces/HttpRequest";
import { HttpResponse } from "@adapters/controllers/interfaces/HttpResponse";
import { AuthenticateResponse } from "@use-cases/auth/Authenticate";
import { handleError, success, created, noContent, badRequest } from "@adapters/controllers/helpers/http";
import { ContactValidator } from "@adapters/validators/ContactValidator";

export class ContactController {
    constructor(
        private readonly logger: Logger,
        private readonly fetchContactsUseCase: FetchContacts,
        private readonly addContactUseCase: AddContact,
        private readonly removeContactUseCase: RemoveContact,
        private readonly favoriteContactUseCase: FavoriteContact,
        private readonly blockUserUseCase: BlockUser,
    ) {}

    /**
     * Lists the caller's contacts with the contact's public profile joined in.
     *
     * @param req - Query params: `filter` (all|favorites|recent|blocked), `page`, `limit`
     * @returns 200 with `PaginatedResult<Contact>`
     */
    async fetchContacts(
        req: HttpRequest<
            undefined,
            undefined,
            undefined,
            { filter?: string; page?: string; limit?: string },
            AuthenticateResponse
        >,
    ): Promise<HttpResponse<PaginatedResult<Contact> | Error>> {
        try {
            const error = ContactValidator.validateList(req.query);
            if (error) return badRequest(error);

            const result = await this.fetchContactsUseCase.execute({
                owner_id: req.user!.id,
                filter: req.query?.filter as ContactListFilter | undefined,
                page: req.query?.page ? Number(req.query.page) : undefined,
                limit: req.query?.limit ? Number(req.query.limit) : undefined,
            });

            return success(result);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Adds another user to the caller's contacts.
     *
     * @param req - Body must contain `user_id` (the target user's id)
     * @returns 201 with the new `Contact`, or 409 if already a contact
     */
    async addContact(
        req: HttpRequest<{ user_id: string }, undefined, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<Contact | Error>> {
        try {
            const error = ContactValidator.validateAdd(req.body);
            if (error) return badRequest(error);

            const contact = await this.addContactUseCase.execute({
                owner_id: req.user!.id,
                user_id: req.body!.user_id,
            });

            return created(contact);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Removes a contact (soft-delete; re-adding restores the row).
     *
     * @param req - Route param `id` (contact document id)
     * @returns 204 No Content, or 404 if not the caller's contact
     */
    async removeContact(
        req: HttpRequest<undefined, { id: string }, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<undefined | Error>> {
        try {
            const error = ContactValidator.validateContactId(req.params);
            if (error) return badRequest(error);

            await this.removeContactUseCase.execute({ owner_id: req.user!.id, contact_id: req.params!.id });
            return noContent();
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Toggles (or explicitly sets) a contact's favorite flag.
     *
     * @param req - Route param `id`; optional body `{ favorite: boolean }` — omitted = toggle
     * @returns 200 with the updated `Contact`
     */
    async favoriteContact(
        req: HttpRequest<{ favorite?: boolean }, { id: string }, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<Contact | Error>> {
        try {
            const error = ContactValidator.validateContactId(req.params) || ContactValidator.validateFavorite(req.body);
            if (error) return badRequest(error);

            const contact = await this.favoriteContactUseCase.execute({
                owner_id: req.user!.id,
                contact_id: req.params!.id,
                favorite: req.body?.favorite,
            });

            return success(contact);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Blocks a user (creates the contact row if the user is a stranger).
     *
     * @param req - Body must contain `user_id`
     * @returns 200 with the blocked `Contact`
     */
    async blockUser(
        req: HttpRequest<{ user_id: string }, undefined, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<Contact | Error>> {
        try {
            const error = ContactValidator.validateBlock(req.body);
            if (error) return badRequest(error);

            const contact = await this.blockUserUseCase.execute({
                owner_id: req.user!.id,
                user_id: req.body!.user_id,
                blocked: true,
            });

            return success(contact);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Unblocks a previously blocked user.
     *
     * @param req - Body must contain `user_id`
     * @returns 200 with the updated `Contact`, or 404 if the user was not blocked
     */
    async unblockUser(
        req: HttpRequest<{ user_id: string }, undefined, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<Contact | Error>> {
        try {
            const error = ContactValidator.validateBlock(req.body);
            if (error) return badRequest(error);

            const contact = await this.blockUserUseCase.execute({
                owner_id: req.user!.id,
                user_id: req.body!.user_id,
                blocked: false,
            });

            return success(contact);
        } catch (e) {
            return handleError(e);
        }
    }
}
