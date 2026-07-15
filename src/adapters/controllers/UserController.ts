import { Logger, PaginatedResult } from "@domain/types/Common";
import { User } from "@domain/entities/User";
import { FetchProfile } from "@use-cases/user/FetchProfile";
import { EditProfile, EditProfileRequest } from "@use-cases/user/EditProfile";
import { SearchUsers } from "@use-cases/user/SearchUsers";
import { FetchUserByUsername } from "@use-cases/user/FetchUserByUsername";
import { PublicUser } from "@use-cases/user/PublicUser";
import { HttpRequest } from "@adapters/controllers/interfaces/HttpRequest";
import { HttpResponse } from "@adapters/controllers/interfaces/HttpResponse";
import { AuthenticateResponse } from "@use-cases/auth/Authenticate";
import { handleError, success, badRequest } from "@adapters/controllers/helpers/http";
import { UserValidator } from "@adapters/validators/UserValidator";

export class UserController {
    constructor(
        private readonly logger: Logger,
        private readonly fetchProfileUseCase: FetchProfile,
        private readonly editProfileUseCase: EditProfile,
        private readonly searchUsersUseCase: SearchUsers,
        private readonly fetchUserByUsernameUseCase: FetchUserByUsername,
    ) {}

    /**
     * Returns the authenticated user's full profile.
     *
     * @param req - Requires an authenticated user (`req.user`)
     * @returns 200 with the caller's `User` document
     */
    async fetchMe(
        req: HttpRequest<undefined, undefined, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<User | Error>> {
        try {
            const user = await this.fetchProfileUseCase.execute({ id: req.user!.id });
            return success(user);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Partially updates the authenticated user's profile.
     *
     * @param req - Body may contain `username`, `display_name`, `avatar`, `bio`
     * @returns 200 with the updated `User`, or 409 if the username is taken
     */
    async editProfile(
        req: HttpRequest<EditProfileRequest["data"], undefined, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<User | Error>> {
        try {
            const error = UserValidator.validateEditProfile(req.body);
            if (error) return badRequest(error);

            const user = await this.editProfileUseCase.execute({ id: req.user!.id, data: req.body! });
            return success(user);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Searches users by username or display name, excluding the caller.
     *
     * @param req - Query params: `q` (min 2 chars), `page` (default 1), `limit` (default 10)
     * @returns 200 with `PaginatedResult<PublicUser>`
     */
    async searchUsers(
        req: HttpRequest<
            undefined,
            undefined,
            undefined,
            { q?: string; page?: string; limit?: string },
            AuthenticateResponse
        >,
    ): Promise<HttpResponse<PaginatedResult<PublicUser> | Error>> {
        try {
            const error = UserValidator.validateSearch({
                search: req.query?.q,
                page: req.query?.page,
                limit: req.query?.limit,
            });
            if (error) return badRequest(error);

            const result = await this.searchUsersUseCase.execute({
                requester_id: req.user!.id,
                search: req.query!.q!,
                page: req.query?.page ? Number(req.query.page) : undefined,
                limit: req.query?.limit ? Number(req.query.limit) : undefined,
            });

            return success(result);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Returns another user's public profile by username (case-insensitive).
     *
     * @param req - Route param `username`
     * @returns 200 with `PublicUser`, or 404 if not found
     */
    async fetchUserByUsername(
        req: HttpRequest<undefined, { username: string }, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<PublicUser | Error>> {
        try {
            const error = UserValidator.validateFetchByUsername(req.params);
            if (error) return badRequest(error);

            const user = await this.fetchUserByUsernameUseCase.execute({ username: req.params!.username });
            return success(user);
        } catch (e) {
            return handleError(e);
        }
    }
}
