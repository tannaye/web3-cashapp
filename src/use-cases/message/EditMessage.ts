import { Logger } from "@domain/types/Common";
import { MessageRepositoryInterface } from "@domain/interfaces/repositories/MessageRepositoryInterface";
import { ChatRepositoryInterface } from "@domain/interfaces/repositories/ChatRepositoryInterface";
import { RealtimeServiceInterface } from "@domain/interfaces/services/RealtimeServiceInterface";
import { realtimeEvents } from "@domain/types/RealtimeEvents";
import { Message, messageType } from "@domain/entities/Message";
import { buildLastMessageSnapshot } from "@use-cases/message/MessageSnapshot";
import BadRequestError from "@domain/errors/BadRequestError";
import NotFoundError from "@domain/errors/NotFoundError";
import ForbiddenError from "@domain/errors/ForbiddenError";

export interface EditMessageRequest {
    user_id: string;
    message_id: string;
    text: string;
}

export class EditMessage {
    constructor(
        private readonly logger: Logger,
        private readonly messageRepo: MessageRepositoryInterface,
        private readonly chatRepo: ChatRepositoryInterface,
        private readonly realtime: RealtimeServiceInterface,
    ) {}

    async execute(data: EditMessageRequest): Promise<Message> {
        this.logger.debug("Edit Message Use Case");

        const message = await this.messageRepo.getMessageById(data.message_id);
        if (!message) throw new NotFoundError("Message not found");
        if (message.sender !== data.user_id) throw new ForbiddenError("You can only edit your own messages");
        if (message.deleted_for_everyone) throw new BadRequestError("This message has been deleted");
        if (message.type !== messageType.text) throw new BadRequestError("Only text messages can be edited");

        const updated = await this.messageRepo.editMessage(data.message_id, {
            text: data.text,
            edited_at: new Date(),
        });
        if (!updated) throw new NotFoundError("Message not found");

        // Keep the chat's preview in sync when the edited message is the latest one.
        const chat = await this.chatRepo.getChatById(message.chat, data.user_id);
        if (chat?.last_message?.id === updated.id) {
            await this.chatRepo.updateLastMessageSnapshot(chat.id, buildLastMessageSnapshot(updated));
        }

        if (chat) {
            this.realtime.emitToChat(chat.id, chat.participants, realtimeEvents.messageEdited, {
                chat_id: chat.id,
                message: updated,
            });
        }

        return updated;
    }
}
