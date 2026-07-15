import {
    ref,
    ok,
    createdResponse,
    noContentResponse,
    badRequest,
    unauthorized,
    forbidden,
    notFound,
    bodyJson,
    paginated,
    pathParam,
    queryParam,
} from "@infra/swagger/helpers";

const messageIdParam = pathParam("id", "Message id");

export const messagePaths: Record<string, any> = {
    "/messages": {
        post: {
            tags: ["Messages"],
            summary: "Send a message",
            requestBody: bodyJson(
                {
                    type: "object",
                    required: ["chat_id", "text"],
                    properties: {
                        chat_id: { type: "string" },
                        text: { type: "string", maxLength: 2000 },
                        reply_to: { type: "string", description: "Id of the quoted message" },
                    },
                },
                { chat_id: "665f1c2ab79e2d0012345678", text: "Lunch?" },
            ),
            responses: {
                "201": createdResponse(ref("Message")),
                "400": badRequest,
                "401": unauthorized,
                "403": forbidden,
                "404": notFound,
            },
        },
    },
    "/messages/{chatId}": {
        get: {
            tags: ["Messages"],
            summary: "List a chat's messages",
            description: "Newest first. `search` filters by text; `pinned=true` lists pinned messages only.",
            parameters: [
                pathParam("chatId", "Chat id"),
                queryParam("search", "Text search term", { type: "string", minLength: 1 }),
                queryParam("pinned", "Only pinned messages", { type: "string", enum: ["true", "false"] }),
                queryParam("page", "Page number", { type: "integer", minimum: 1, default: 1 }),
                queryParam("limit", "Items per page", { type: "integer", minimum: 1, maximum: 100, default: 30 }),
            ],
            responses: {
                "200": ok(paginated(ref("Message"))),
                "400": badRequest,
                "401": unauthorized,
                "404": notFound,
            },
        },
    },
    "/messages/{chatId}/read": {
        patch: {
            tags: ["Messages"],
            summary: "Mark a chat as read",
            description: "Stamps read receipts on the other side's messages and resets my unread counter.",
            parameters: [pathParam("chatId", "Chat id")],
            responses: {
                "200": ok({ type: "object", properties: { read: { type: "integer", example: 4 } } }),
                "400": badRequest,
                "401": unauthorized,
                "404": notFound,
            },
        },
    },
    "/messages/{id}": {
        patch: {
            tags: ["Messages"],
            summary: "Edit a message (sender only)",
            parameters: [messageIdParam],
            requestBody: bodyJson({
                type: "object",
                required: ["text"],
                properties: { text: { type: "string", maxLength: 2000 } },
            }),
            responses: {
                "200": ok(ref("Message")),
                "400": badRequest,
                "401": unauthorized,
                "403": forbidden,
                "404": notFound,
            },
        },
        delete: {
            tags: ["Messages"],
            summary: "Delete a message",
            description:
                "`for_everyone: true` tombstones the message for both sides (sender only); default hides it for me.",
            parameters: [messageIdParam],
            requestBody: bodyJson({ type: "object", properties: { for_everyone: { type: "boolean" } } }),
            responses: {
                "204": noContentResponse,
                "400": badRequest,
                "401": unauthorized,
                "403": forbidden,
                "404": notFound,
            },
        },
    },
    "/messages/{id}/reactions": {
        post: {
            tags: ["Messages"],
            summary: "React to a message",
            description: "One reaction per user — reacting again replaces the previous emoji.",
            parameters: [messageIdParam],
            requestBody: bodyJson(
                { type: "object", required: ["emoji"], properties: { emoji: { type: "string", maxLength: 16 } } },
                { emoji: "🔥" },
            ),
            responses: { "200": ok(ref("Message")), "400": badRequest, "401": unauthorized, "404": notFound },
        },
        delete: {
            tags: ["Messages"],
            summary: "Remove my reaction",
            parameters: [messageIdParam],
            responses: { "200": ok(ref("Message")), "400": badRequest, "401": unauthorized, "404": notFound },
        },
    },
    "/messages/{id}/pin": {
        patch: {
            tags: ["Messages"],
            summary: "Pin / unpin a message",
            description: "Omit the body to toggle; pass { pinned } to set explicitly.",
            parameters: [messageIdParam],
            requestBody: bodyJson({ type: "object", properties: { pinned: { type: "boolean" } } }),
            responses: { "200": ok(ref("Message")), "400": badRequest, "401": unauthorized, "404": notFound },
        },
    },
};
