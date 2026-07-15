import { Logger, PaginatedResult } from "@domain/types/Common";
import { MessageRepositoryInterface } from "@domain/interfaces/repositories/MessageRepositoryInterface";
import { ChatRepositoryInterface } from "@domain/interfaces/repositories/ChatRepositoryInterface";
import { Message } from "@domain/entities/Message";
import NotFoundError from "@domain/errors/NotFoundError";

export interface FetchMessagesRequest {
    user_id: string;
    chat_id: string;
    search?: string;
    pinned?: boolean;
    page?: number;
    limit?: number;
}

export class FetchMessages {
    constructor(
        private readonly logger: Logger,
        private readonly messageRepo: MessageRepositoryInterface,
        private readonly chatRepo: ChatRepositoryInterface,
    ) {}

    async execute(data: FetchMessagesRequest): Promise<PaginatedResult<Message>> {
        this.logger.debug("Fetch Messages Use Case");

        const chat = await this.chatRepo.getChatById(data.chat_id, data.user_id);
        if (!chat) throw new NotFoundError("Chat not found");

        return this.messageRepo.listMessages(
            chat.id,
            data.user_id,
            { search: data.search, pinned: data.pinned },
            { pagination: { page: data.page || 1, limit: data.limit || 30 } },
        );
    }
}
