import { Message, MessageProps } from "@domain/entities/Message";
import { PaginatedResult, RepoOptions } from "@domain/types/Common";

export interface ListMessagesFilter {
    search?: string;
    pinned?: boolean;
}

export interface MessageRepositoryInterface {
    createMessage(data: Omit<MessageProps, "id" | "created_at" | "updated_at" | "reply_to_message">): Promise<Message>;
    getMessageById(id: string, options?: RepoOptions): Promise<Message | null>;
    editMessage(id: string, data: Partial<MessageProps>, options?: RepoOptions): Promise<Message | null>;
    /** Lists a chat's messages for a viewer (hides their delete-for-me rows), newest first. */
    listMessages(
        chatId: string,
        viewerId: string,
        filter: ListMessagesFilter,
        options?: RepoOptions,
    ): Promise<PaginatedResult<Message>>;
    /** Marks all messages from the other participant as read; returns how many changed. */
    markRead(chatId: string, readerId: string): Promise<number>;
    /** Sets (replacing any previous) the user's reaction on a message. */
    setReaction(messageId: string, userId: string, emoji: string): Promise<Message | null>;
    removeReaction(messageId: string, userId: string): Promise<Message | null>;
    /** Adds the user to the message's delete-for-me list. */
    deleteForUser(messageId: string, userId: string): Promise<Message | null>;
}
