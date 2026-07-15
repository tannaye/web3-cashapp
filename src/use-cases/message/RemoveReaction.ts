import { Logger } from "@domain/types/Common";
import { MessageRepositoryInterface } from "@domain/interfaces/repositories/MessageRepositoryInterface";
import { ChatRepositoryInterface } from "@domain/interfaces/repositories/ChatRepositoryInterface";
import { RealtimeServiceInterface } from "@domain/interfaces/services/RealtimeServiceInterface";
import { realtimeEvents } from "@domain/types/RealtimeEvents";
import { Message } from "@domain/entities/Message";
import NotFoundError from "@domain/errors/NotFoundError";

export interface RemoveReactionRequest {
    user_id: string;
    message_id: string;
}

export class RemoveReaction {
    constructor(
        private readonly logger: Logger,
        private readonly messageRepo: MessageRepositoryInterface,
        private readonly chatRepo: ChatRepositoryInterface,
        private readonly realtime: RealtimeServiceInterface,
    ) {}

    async execute(data: RemoveReactionRequest): Promise<Message> {
        this.logger.debug("Remove Reaction Use Case");

        const message = await this.messageRepo.getMessageById(data.message_id);
        if (!message) throw new NotFoundError("Message not found");

        const chat = await this.chatRepo.getChatById(message.chat, data.user_id);
        if (!chat) throw new NotFoundError("Message not found");

        const updated = await this.messageRepo.removeReaction(data.message_id, data.user_id);
        if (!updated) throw new NotFoundError("Message not found");

        this.realtime.emitToChat(chat.id, chat.participants, realtimeEvents.messageEdited, {
            chat_id: chat.id,
            message: updated,
        });

        return updated;
    }
}
