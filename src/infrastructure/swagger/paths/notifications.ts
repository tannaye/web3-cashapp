import { ref, ok, badRequest, unauthorized, bodyJson, paginated, pageParams, queryParam } from "@infra/swagger/helpers";

export const notificationPaths: Record<string, any> = {
    "/notifications": {
        get: {
            tags: ["Notifications"],
            summary: "List my notifications",
            parameters: [
                queryParam("unread", "Only unread notifications", { type: "string", enum: ["true", "false"] }),
                ...pageParams,
            ],
            responses: {
                "200": ok({
                    type: "object",
                    properties: {
                        notifications: paginated(ref("Notification")),
                        unread: { type: "integer", example: 5 },
                    },
                }),
                "400": badRequest,
                "401": unauthorized,
            },
        },
    },
    "/notifications/read": {
        patch: {
            tags: ["Notifications"],
            summary: "Mark notifications as read",
            description: "Pass specific ids, or an empty body to mark everything read.",
            requestBody: bodyJson({
                type: "object",
                properties: { ids: { type: "array", items: { type: "string" } } },
            }),
            responses: {
                "200": ok({ type: "object", properties: { read: { type: "integer", example: 5 } } }),
                "400": badRequest,
                "401": unauthorized,
            },
        },
    },
};
