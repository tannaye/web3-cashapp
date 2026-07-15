import { ref, ok, badRequest, unauthorized, noContentResponse, bodyJson, noAuth } from "@infra/swagger/helpers";

export const authPaths: Record<string, any> = {
    "/auth/challenge": {
        post: {
            tags: ["Auth"],
            summary: "Request a sign-in challenge",
            description:
                "Returns a nonce + human-readable message the wallet must sign. Challenges are single-use and expire after a few minutes.",
            security: noAuth,
            requestBody: bodyJson(
                {
                    type: "object",
                    required: ["wallet_address"],
                    properties: { wallet_address: { type: "string", minLength: 32, maxLength: 44 } },
                },
                { wallet_address: "4Nd1mYQFsVh4nN2K5xU8DfbP7uKQhXWn3sT9YbGmC2Pz" },
            ),
            responses: { "200": ok(ref("Challenge")), "400": badRequest, "429": { description: "Rate limited" } },
        },
    },
    "/auth/verify": {
        post: {
            tags: ["Auth"],
            summary: "Verify a signed challenge and sign in",
            description:
                "Verifies the ed25519 signature over the challenge message. Creates the user on first sign-in and issues the token trio.",
            security: noAuth,
            requestBody: bodyJson(
                {
                    type: "object",
                    required: ["wallet_address", "signature", "nonce"],
                    properties: {
                        wallet_address: { type: "string" },
                        signature: { type: "string", description: "Base58 detached signature from the wallet" },
                        nonce: { type: "string" },
                    },
                },
                {
                    wallet_address: "4Nd1mYQFsVh4nN2K5xU8DfbP7uKQhXWn3sT9YbGmC2Pz",
                    signature: "3yZe7d...base58...",
                    nonce: "b3Kd92hFqL0Zx8Nw1JcYtR5uVmA7GsPe",
                },
            ),
            responses: {
                "200": ok({
                    allOf: [ref("SessionTokens"), { type: "object", properties: { user: ref("User") } }],
                }),
                "400": badRequest,
                "401": unauthorized,
            },
        },
    },
    "/auth/refresh": {
        post: {
            tags: ["Auth"],
            summary: "Rotate a refresh token",
            description:
                "Exchanges a single-use refresh token for a fresh token trio. The old refresh token is revoked.",
            security: noAuth,
            requestBody: bodyJson({
                type: "object",
                required: ["refresh_token"],
                properties: { refresh_token: { type: "string" } },
            }),
            responses: { "200": ok(ref("SessionTokens")), "400": badRequest, "401": unauthorized },
        },
    },
    "/auth/logout": {
        post: {
            tags: ["Auth"],
            summary: "Log out",
            description: "Revokes the caller's API token.",
            responses: { "204": noContentResponse, "400": badRequest, "401": unauthorized },
        },
    },
};
