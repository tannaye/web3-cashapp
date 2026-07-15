import { noContentResponse, badRequest, unauthorized, bodyJson, pathParam } from "@infra/swagger/helpers";

export const devicePaths: Record<string, any> = {
    "/devices/register": {
        post: {
            tags: ["Devices"],
            summary: "Register a push token",
            description: "Idempotent — registering the same token twice is a no-op.",
            requestBody: bodyJson(
                {
                    type: "object",
                    required: ["token"],
                    properties: { token: { type: "string", minLength: 10, maxLength: 512 } },
                },
                { token: "fcm-device-token-example" },
            ),
            responses: { "204": noContentResponse, "400": badRequest, "401": unauthorized },
        },
    },
    "/devices/{id}": {
        delete: {
            tags: ["Devices"],
            summary: "Unregister a push token",
            parameters: [pathParam("id", "The URL-encoded push token", { type: "string" })],
            responses: { "204": noContentResponse, "400": badRequest, "401": unauthorized },
        },
    },
};
