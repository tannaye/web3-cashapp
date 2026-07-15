import { Logger } from "@domain/types/Common";
import { MessageRepositoryInterface } from "@domain/interfaces/repositories/MessageRepositoryInterface";
import { ChatRepositoryInterface } from "@domain/interfaces/repositories/ChatRepositoryInterface";
import { ContactRepositoryInterface } from "@domain/interfaces/repositories/ContactRepositoryInterface";
import { RealtimeServiceInterface } from "@domain/interfaces/services/RealtimeServiceInterface";
import { realtimeEvents } from "@domain/types/RealtimeEvents";
import { Message, messageType } from "@domain/entities/Message";
import { buildLastMessageSnapshot } from "@use-cases/message/MessageSnapshot";

export interface CreatePaymentMessageRequest {
    chat_id: string;
    sender_id: string;
    receiver_id: string;
    text: string;
    payment_request?: string;
    transaction?: string;
}

/**
 * Drops a payment card into the chat timeline: creates the payment-type
 * message, refreshes the chat's last-message snapshot + unread counter, and
 * surfaces the pair in both users' recent contacts. Close collaborator of
 * RequestPayment / SendPayment — instantiated by them, not HTTP-exposed.
 */
export class CreatePaymentMessage {
    constructor(
        private readonly logger: Logger,
        private readonly messageRepo: MessageRepositoryInterface,
        private readonly chatRepo: ChatRepositoryInterface,
        private readonly contactRepo: ContactRepositoryInterface,
        private readonly realtime: RealtimeServiceInterface,
    ) {}

    async execute(data: CreatePaymentMessageRequest): Promise<Message> {
        this.logger.debug("Create Payment Message Use Case");

        const message = await this.messageRepo.createMessage({
            chat: data.chat_id,
            sender: data.sender_id,
            type: messageType.payment,
            text: data.text,
            reply_to: null,
            reactions: [],
            deleted_for_everyone: false,
            pinned: false,
            payment_request: data.payment_request ?? null,
            transaction: data.transaction ?? null,
        });

        await Promise.all([
            this.chatRepo.setLastMessage(data.chat_id, buildLastMessageSnapshot(message), data.receiver_id),
            this.contactRepo.touchInteraction(data.sender_id, data.receiver_id),
            this.contactRepo.touchInteraction(data.receiver_id, data.sender_id),
        ]);

        this.realtime.emitToChat(data.chat_id, [data.sender_id, data.receiver_id], realtimeEvents.newMessage, {
            chat_id: data.chat_id,
            message,
        });

        return message;
    }
}
