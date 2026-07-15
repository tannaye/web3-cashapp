import { Logger } from "@domain/types/Common";
import { MessageRepositoryInterface } from "@domain/interfaces/repositories/MessageRepositoryInterface";
import { ChatRepositoryInterface } from "@domain/interfaces/repositories/ChatRepositoryInterface";
import { RealtimeServiceInterface } from "@domain/interfaces/services/RealtimeServiceInterface";
import { realtimeEvents } from "@domain/types/RealtimeEvents";
import { Message } from "@domain/entities/Message";
import BadRequestError from "@domain/errors/BadRequestError";
import NotFoundError from "@domain/errors/NotFoundError";

export interface ReactToMessageRequest {
    user_id: string;
    message_id: string;
    emoji: string;
}

export class ReactToMessage {
    constructor(
        private readonly logger: Logger,
        private readonly messageRepo: MessageRepositoryInterface,
        private readonly chatRepo: ChatRepositoryInterface,
        private readonly realtime: RealtimeServiceInterface,
    ) {}

    async execute(data: ReactToMessageRequest): Promise<Message> {
        this.logger.debug("React To Message Use Case");

        const message = await this.messageRepo.getMessageById(data.message_id);
        if (!message) throw new NotFoundError("Message not found");
        if (message.deleted_for_everyone) throw new BadRequestError("You cannot react to a deleted message");

        const chat = await this.chatRepo.getChatById(message.chat, data.user_id);
        if (!chat) throw new NotFoundError("Message not found");

        const updated = await this.messageRepo.setReaction(data.message_id, data.user_id, data.emoji);
        if (!updated) throw new NotFoundError("Message not found");

        this.realtime.emitToChat(chat.id, chat.participants, realtimeEvents.messageEdited, {
            chat_id: chat.id,
            message: updated,
        });

        return updated;
    }
}
