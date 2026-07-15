import { LastMessageSnapshot } from "@domain/entities/Chat";
import { Message } from "@domain/entities/Message";

/** Max preview length stored on the chat's denormalized last-message snapshot. */
const PREVIEW_LENGTH = 140;

export const buildLastMessageSnapshot = (message: Message): LastMessageSnapshot => ({
    id: message.id,
    sender: message.sender,
    type: message.type,
    text: message.text ? message.text.slice(0, PREVIEW_LENGTH) : undefined,
    created_at: message.created_at,
    deleted: message.deleted_for_everyone || undefined,
});
