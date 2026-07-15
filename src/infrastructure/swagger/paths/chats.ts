import {
    ref,
    ok,
    createdResponse,
    badRequest,
    unauthorized,
    forbidden,
    notFound,
    bodyJson,
    paginated,
    pageParams,
    pathParam,
} from "@infra/swagger/helpers";

export const chatPaths: Record<string, any> = {
    "/chats": {
        get: {
            tags: ["Chats"],
            summary: "List my chats",
            description:
                "Most recent activity first, with the other participant's profile, last-message preview, and my unread count.",
            parameters: pageParams,
            responses: { "200": ok(paginated(ref("Chat"))), "400": badRequest, "401": unauthorized },
        },
        post: {
            tags: ["Chats"],
            summary: "Open a chat with another user",
            description: "Returns 201 when newly created, 200 with the existing chat when the pair already has one.",
            requestBody: bodyJson(
                { type: "object", required: ["user_id"], properties: { user_id: { type: "string" } } },
                { user_id: "665f1c2ab79e2d0012345678" },
            ),
            responses: {
                "200": ok(ref("Chat"), "Chat already existed"),
                "201": createdResponse(ref("Chat")),
                "400": badRequest,
                "401": unauthorized,
                "403": forbidden,
                "404": notFound,
            },
        },
    },
    "/chats/{id}": {
        get: {
            tags: ["Chats"],
            summary: "Get a chat",
            parameters: [pathParam("id", "Chat id")],
            responses: { "200": ok(ref("Chat")), "400": badRequest, "401": unauthorized, "404": notFound },
        },
    },
};
