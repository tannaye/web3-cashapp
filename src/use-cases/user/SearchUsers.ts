import { Logger, PaginatedResult } from "@domain/types/Common";
import { UserRepositoryInterface } from "@domain/interfaces/repositories/UserRepositoryInterface";
import { PublicUser, toPublicUser } from "@use-cases/user/PublicUser";

export interface SearchUsersRequest {
    requester_id: string;
    search: string;
    page?: number;
    limit?: number;
}

export class SearchUsers {
    constructor(
        private readonly logger: Logger,
        private readonly userRepo: UserRepositoryInterface,
    ) {}

    async execute(data: SearchUsersRequest): Promise<PaginatedResult<PublicUser>> {
        this.logger.debug("Search Users Use Case");

        const result = await this.userRepo.searchUsers(data.search, data.requester_id, {
            pagination: { page: data.page || 1, limit: data.limit || 10 },
        });

        return { ...result, data: result.data.map(toPublicUser) };
    }
}
