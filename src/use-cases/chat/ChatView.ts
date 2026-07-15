import { Chat } from "@domain/entities/Chat";
import { ContactUserSummary } from "@domain/entities/Contact";

/**
 * Resolves a chat for a specific viewer: fills `other`, `other_user`, and the
 * viewer's `unread_count`. List queries do this inside the aggregation; single
 * fetches compose it here instead.
 */
export const resolveChatForViewer = (chat: Chat, viewerId: string, otherUser?: ContactUserSummary): Chat => {
    const other = chat.participants.find(p => p !== viewerId);
    return new Chat({
        ...chat,
        other,
        other_user: otherUser ?? chat.other_user,
        unread_count: chat.unread_counts[viewerId] ?? 0,
    });
};
