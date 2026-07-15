import { Logger, PaginatedResult } from "@domain/types/Common";
import { ChatRepositoryInterface } from "@domain/interfaces/repositories/ChatRepositoryInterface";
import { Chat } from "@domain/entities/Chat";

export interface FetchChatsRequest {
    user_id: string;
    page?: number;
    limit?: number;
}

export class FetchChats {
    constructor(
        private readonly logger: Logger,
        private readonly chatRepo: ChatRepositoryInterface,
    ) {}

    async execute(data: FetchChatsRequest): Promise<PaginatedResult<Chat>> {
        this.logger.debug("Fetch Chats Use Case");

        return this.chatRepo.listChats(data.user_id, {
            pagination: { page: data.page || 1, limit: data.limit || 20 },
        });
    }
}
