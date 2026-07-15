import { Chat, LastMessageSnapshot } from "@domain/entities/Chat";
import { PaginatedResult, RepoOptions } from "@domain/types/Common";

export interface CreateChatResult {
    chat: Chat;
    /** True when the chat between the pair already existed. */
    existed: boolean;
}

export interface ChatRepositoryInterface {
    /** Returns the existing chat for the pair or creates it (dedup is index-enforced). */
    createChat(userAId: string, userBId: string): Promise<CreateChatResult>;
    /** Fetches a chat only if `userId` is a participant. */
    getChatById(id: string, userId: string, options?: RepoOptions): Promise<Chat | null>;
    getChatByUsers(userAId: string, userBId: string, options?: RepoOptions): Promise<Chat | null>;
    /** Lists a user's chats, most recent activity first, with the other participant's profile joined. */
    listChats(userId: string, options?: RepoOptions): Promise<PaginatedResult<Chat>>;
    /** Updates the last-message snapshot and increments the receiver's unread counter (used by messages). */
    setLastMessage(chatId: string, snapshot: LastMessageSnapshot, unreadForUserId: string): Promise<void>;
    /** Resets `userId`'s unread counter on the chat (used when messages are read). */
    resetUnread(chatId: string, userId: string): Promise<void>;
    /** Replaces the last-message snapshot without touching unread counters (edits / delete-for-everyone). */
    updateLastMessageSnapshot(chatId: string, snapshot: LastMessageSnapshot): Promise<void>;
}
