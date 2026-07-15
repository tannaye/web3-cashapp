/**
 * Canonical socket event names, shared by the server and documented for clients.
 * Client → server: join_chat, leave_chat, typing, stop_typing.
 * Server → client: everything else.
 */
export const realtimeEvents = {
    // Client → server
    joinChat: "join_chat",
    leaveChat: "leave_chat",
    typing: "typing",
    stopTyping: "stop_typing",

    // Server → client
    newMessage: "new_message",
    messageEdited: "message_edited",
    messageDeleted: "message_deleted",
    messageRead: "message_read",
    paymentRequest: "payment_request",
    paymentUpdated: "payment_updated",
    presenceUpdated: "presence_updated",
} as const;

export type RealtimeEvent = (typeof realtimeEvents)[keyof typeof realtimeEvents];
