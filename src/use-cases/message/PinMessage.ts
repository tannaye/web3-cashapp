import { Logger } from "@domain/types/Common";
import { MessageRepositoryInterface } from "@domain/interfaces/repositories/MessageRepositoryInterface";
import { ChatRepositoryInterface } from "@domain/interfaces/repositories/ChatRepositoryInterface";
import { RealtimeServiceInterface } from "@domain/interfaces/services/RealtimeServiceInterface";
import { realtimeEvents } from "@domain/types/RealtimeEvents";
import { Message } from "@domain/entities/Message";
import BadRequestError from "@domain/errors/BadRequestError";
import NotFoundError from "@domain/errors/NotFoundError";

export interface PinMessageRequest {
    user_id: string;
    message_id: string;
    /** Explicit target state; omitted = toggle the current value. */
    pinned?: boolean;
}

export class PinMessage {
    constructor(
        private readonly logger: Logger,
        private readonly messageRepo: MessageRepositoryInterface,
        private readonly chatRepo: ChatRepositoryInterface,
        private readonly realtime: RealtimeServiceInterface,
    ) {}

    async execute(data: PinMessageRequest): Promise<Message> {
        this.logger.debug("Pin Message Use Case");

        const message = await this.messageRepo.getMessageById(data.message_id);
        if (!message) throw new NotFoundError("Message not found");
        if (message.deleted_for_everyone) throw new BadRequestError("You cannot pin a deleted message");

        const chat = await this.chatRepo.getChatById(message.chat, data.user_id);
        if (!chat) throw new NotFoundError("Message not found");

        const target = data.pinned ?? !message.pinned;
        const updated = await this.messageRepo.editMessage(data.message_id, {
            pinned: target,
            pinned_at: target ? new Date() : null,
        });
        if (!updated) throw new NotFoundError("Message not found");

        this.realtime.emitToChat(chat.id, chat.participants, realtimeEvents.messageEdited, {
            chat_id: chat.id,
            message: updated,
        });

        return updated;
    }
}
