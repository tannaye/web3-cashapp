import {
    ref,
    ok,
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

export const userPaths: Record<string, any> = {
    "/users/me": {
        get: {
            tags: ["Users"],
            summary: "Get my profile",
            responses: { "200": ok(ref("User")), "401": unauthorized, "404": notFound },
        },
    },
    "/users/profile": {
        patch: {
            tags: ["Users"],
            summary: "Update my profile",
            description: "Usernames are lowercased and must be unique (3-20 chars, a-z, 0-9, underscore).",
            requestBody: bodyJson(
                {
                    type: "object",
                    properties: {
                        username: { type: "string", pattern: "^[a-zA-Z0-9_]{3,20}$" },
                        display_name: { type: "string", maxLength: 50 },
                        avatar: { type: "string", format: "uri" },
                        bio: { type: "string", maxLength: 160 },
                    },
                },
                { username: "satoshi_01", display_name: "Satoshi", bio: "gm" },
            ),
            responses: {
                "200": ok(ref("User")),
                "400": badRequest,
                "401": unauthorized,
                "409": conflict,
            },
        },
    },
    "/users/search": {
        get: {
            tags: ["Users"],
            summary: "Search users",
            description: "Matches username and display name. Excludes the caller and inactive accounts.",
            parameters: [queryParam("q", "Search term (min 2 chars)", { type: "string", minLength: 2 }), ...pageParams],
            responses: { "200": ok(paginated(ref("PublicUser"))), "400": badRequest, "401": unauthorized },
        },
    },
    "/users/{username}": {
        get: {
            tags: ["Users"],
            summary: "Get a public profile by username",
            parameters: [pathParam("username", "Username (case-insensitive)", { type: "string" })],
            responses: { "200": ok(ref("PublicUser")), "401": unauthorized, "404": notFound },
        },
    },
};
