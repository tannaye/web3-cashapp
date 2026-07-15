import {
    ref,
    ok,
    createdResponse,
    noContentResponse,
    badRequest,
    unauthorized,
    notFound,
    conflict,
    bodyJson,
    paginated,
    pageParams,
    pathParam,
    queryParam,
} from "@infra/swagger/helpers";

export const contactPaths: Record<string, any> = {
    "/contacts": {
        get: {
            tags: ["Contacts"],
            summary: "List my contacts",
            parameters: [
                queryParam("filter", "Which contacts to list", {
                    type: "string",
                    enum: ["all", "favorites", "recent", "blocked"],
                    default: "all",
                }),
                ...pageParams,
            ],
            responses: { "200": ok(paginated(ref("Contact"))), "400": badRequest, "401": unauthorized },
        },
        post: {
            tags: ["Contacts"],
            summary: "Add a contact",
            requestBody: bodyJson(
                { type: "object", required: ["user_id"], properties: { user_id: { type: "string" } } },
                { user_id: "665f1c2ab79e2d0012345678" },
            ),
            responses: {
                "201": createdResponse(ref("Contact")),
                "400": badRequest,
                "401": unauthorized,
                "404": notFound,
                "409": conflict,
            },
        },
    },
    "/contacts/block": {
        post: {
            tags: ["Contacts"],
            summary: "Block a user",
            description: "Works on strangers too — creates the contact row with is_blocked=true.",
            requestBody: bodyJson({
                type: "object",
                required: ["user_id"],
                properties: { user_id: { type: "string" } },
            }),
            responses: { "200": ok(ref("Contact")), "400": badRequest, "401": unauthorized, "404": notFound },
        },
    },
    "/contacts/unblock": {
        post: {
            tags: ["Contacts"],
            summary: "Unblock a user",
            requestBody: bodyJson({
                type: "object",
                required: ["user_id"],
                properties: { user_id: { type: "string" } },
            }),
            responses: { "200": ok(ref("Contact")), "400": badRequest, "401": unauthorized, "404": notFound },
        },
    },
    "/contacts/{id}": {
        delete: {
            tags: ["Contacts"],
            summary: "Remove a contact",
            parameters: [pathParam("id", "Contact document id")],
            responses: { "204": noContentResponse, "400": badRequest, "401": unauthorized, "404": notFound },
        },
    },
    "/contacts/{id}/favorite": {
        patch: {
            tags: ["Contacts"],
            summary: "Favorite / unfavorite a contact",
            description: "Omit the body to toggle; pass { favorite } to set explicitly.",
            parameters: [pathParam("id", "Contact document id")],
            requestBody: bodyJson({ type: "object", properties: { favorite: { type: "boolean" } } }),
            responses: { "200": ok(ref("Contact")), "400": badRequest, "401": unauthorized, "404": notFound },
        },
    },
};
