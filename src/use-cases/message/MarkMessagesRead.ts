import { Logger } from "@domain/types/Common";
import { MessageRepositoryInterface } from "@domain/interfaces/repositories/MessageRepositoryInterface";
import { ChatRepositoryInterface } from "@domain/interfaces/repositories/ChatRepositoryInterface";
import { RealtimeServiceInterface } from "@domain/interfaces/services/RealtimeServiceInterface";
import { realtimeEvents } from "@domain/types/RealtimeEvents";
import NotFoundError from "@domain/errors/NotFoundError";

export interface MarkMessagesReadRequest {
    user_id: string;
    chat_id: string;
}

export interface MarkMessagesReadResponse {
    read: number;
}

export class MarkMessagesRead {
    constructor(
        private readonly logger: Logger,
        private readonly messageRepo: MessageRepositoryInterface,
        private readonly chatRepo: ChatRepositoryInterface,
        private readonly realtime: RealtimeServiceInterface,
    ) {}

    async execute(data: MarkMessagesReadRequest): Promise<MarkMessagesReadResponse> {
        this.logger.debug("Mark Messages Read Use Case");

        const chat = await this.chatRepo.getChatById(data.chat_id, data.user_id);
        if (!chat) throw new NotFoundError("Chat not found");

        const read = await this.messageRepo.markRead(chat.id, data.user_id);
        await this.chatRepo.resetUnread(chat.id, data.user_id);

        if (read > 0) {
            // Tell the other side their messages were seen.
            this.realtime.emitToChat(chat.id, chat.participants, realtimeEvents.messageRead, {
                chat_id: chat.id,
                reader_id: data.user_id,
                read,
            });
        }

        return { read };
    }
}
