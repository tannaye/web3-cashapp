import { Logger } from "@domain/types/Common";
import { MessageRepositoryInterface } from "@domain/interfaces/repositories/MessageRepositoryInterface";
import { ChatRepositoryInterface } from "@domain/interfaces/repositories/ChatRepositoryInterface";
import { ContactRepositoryInterface } from "@domain/interfaces/repositories/ContactRepositoryInterface";
import { RealtimeServiceInterface } from "@domain/interfaces/services/RealtimeServiceInterface";
import { realtimeEvents } from "@domain/types/RealtimeEvents";
import { Message, messageType } from "@domain/entities/Message";
import { notificationType } from "@domain/entities/Notification";
import { buildLastMessageSnapshot } from "@use-cases/message/MessageSnapshot";
import { CreateNotification } from "@use-cases/notification/CreateNotification";
import BadRequestError from "@domain/errors/BadRequestError";
import NotFoundError from "@domain/errors/NotFoundError";
import ForbiddenError from "@domain/errors/ForbiddenError";

export interface SendMessageRequest {
    sender_id: string;
    chat_id: string;
    text: string;
    reply_to?: string;
}

export class SendMessage {
    constructor(
        private readonly logger: Logger,
        private readonly messageRepo: MessageRepositoryInterface,
        private readonly chatRepo: ChatRepositoryInterface,
        private readonly contactRepo: ContactRepositoryInterface,
        private readonly createNotification: CreateNotification,
        private readonly realtime: RealtimeServiceInterface,
    ) {}

    async execute(data: SendMessageRequest): Promise<Message> {
        this.logger.debug("Send Message Use Case");

        const chat = await this.chatRepo.getChatById(data.chat_id, data.sender_id);
        if (!chat) throw new NotFoundError("Chat not found");

        const receiverId = chat.participants.find(p => p !== data.sender_id)!;

        const [blockedByMe, blockedByThem] = await Promise.all([
            this.contactRepo.isBlocked(data.sender_id, receiverId),
            this.contactRepo.isBlocked(receiverId, data.sender_id),
        ]);
        if (blockedByMe) throw new BadRequestError("Unblock this user first");
        if (blockedByThem) throw new ForbiddenError("You cannot message this user");

        if (data.reply_to) {
            const quoted = await this.messageRepo.getMessageById(data.reply_to);
            if (!quoted || quoted.chat !== chat.id) throw new BadRequestError("Replied-to message not found");
            if (quoted.deleted_for_everyone) throw new BadRequestError("You cannot reply to a deleted message");
        }

        const message = await this.messageRepo.createMessage({
            chat: chat.id,
            sender: data.sender_id,
            type: messageType.text,
            text: data.text,
            reply_to: data.reply_to ?? null,
            reactions: [],
            deleted_for_everyone: false,
            pinned: false,
        });

        await Promise.all([
            this.chatRepo.setLastMessage(chat.id, buildLastMessageSnapshot(message), receiverId),
            // Surface the pair in both users' "recent" contacts.
            this.contactRepo.touchInteraction(data.sender_id, receiverId),
            this.contactRepo.touchInteraction(receiverId, data.sender_id),
        ]);

        this.realtime.emitToChat(chat.id, chat.participants, realtimeEvents.newMessage, {
            chat_id: chat.id,
            message,
        });

        // Best-effort: a failed notification must not fail the send.
        await this.createNotification
            .execute({
                user_id: receiverId,
                type: notificationType.message,
                title: "New message",
                body: data.text.slice(0, 100),
                data: { chat_id: chat.id, message_id: message.id, sender_id: data.sender_id },
            })
            .catch(e => this.logger.warn("Message notification failed", { error: (e as Error).message }));

        return message;
    }
}
