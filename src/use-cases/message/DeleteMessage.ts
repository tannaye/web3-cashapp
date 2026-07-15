import { Logger } from "@domain/types/Common";
import { MessageRepositoryInterface } from "@domain/interfaces/repositories/MessageRepositoryInterface";
import { ChatRepositoryInterface } from "@domain/interfaces/repositories/ChatRepositoryInterface";
import { RealtimeServiceInterface } from "@domain/interfaces/services/RealtimeServiceInterface";
import { realtimeEvents } from "@domain/types/RealtimeEvents";
import { buildLastMessageSnapshot } from "@use-cases/message/MessageSnapshot";
import NotFoundError from "@domain/errors/NotFoundError";
import ForbiddenError from "@domain/errors/ForbiddenError";

export interface DeleteMessageRequest {
    user_id: string;
    message_id: string;
    /** True = tombstone for both participants (sender only); false = hide for me. */
    for_everyone?: boolean;
}

export class DeleteMessage {
    constructor(
        private readonly logger: Logger,
        private readonly messageRepo: MessageRepositoryInterface,
        private readonly chatRepo: ChatRepositoryInterface,
        private readonly realtime: RealtimeServiceInterface,
    ) {}

    async execute(data: DeleteMessageRequest): Promise<void> {
        this.logger.debug("Delete Message Use Case");

        const message = await this.messageRepo.getMessageById(data.message_id);
        if (!message) throw new NotFoundError("Message not found");

        // Only chat participants may act on the message.
        const chat = await this.chatRepo.getChatById(message.chat, data.user_id);
        if (!chat) throw new NotFoundError("Message not found");

        if (data.for_everyone) {
            if (message.sender !== data.user_id) {
                throw new ForbiddenError("You can only delete your own messages for everyone");
            }

            // Tombstone: content is removed for good, the row remains for UI continuity.
            const updated = await this.messageRepo.editMessage(data.message_id, {
                deleted_for_everyone: true,
                text: "",
                reactions: [],
                pinned: false,
                pinned_at: null,
            });

            if (updated && chat.last_message?.id === updated.id) {
                await this.chatRepo.updateLastMessageSnapshot(chat.id, buildLastMessageSnapshot(updated));
            }

            // Delete-for-everyone is visible to both sides; delete-for-me is private.
            this.realtime.emitToChat(chat.id, chat.participants, realtimeEvents.messageDeleted, {
                chat_id: chat.id,
                message_id: data.message_id,
            });
            return;
        }

        await this.messageRepo.deleteForUser(data.message_id, data.user_id);
    }
}
