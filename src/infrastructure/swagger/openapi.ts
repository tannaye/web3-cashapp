import { schemas } from "@infra/swagger/schemas";
import { authPaths } from "@infra/swagger/paths/auth";
import { userPaths } from "@infra/swagger/paths/users";
import { contactPaths } from "@infra/swagger/paths/contacts";
import { chatPaths } from "@infra/swagger/paths/chats";
import { messagePaths } from "@infra/swagger/paths/messages";
import { paymentPaths } from "@infra/swagger/paths/payments";
import { transactionPaths } from "@infra/swagger/paths/transactions";
import { notificationPaths } from "@infra/swagger/paths/notifications";
import { devicePaths } from "@infra/swagger/paths/devices";
import { appName } from "@infra/config/env";

/**
 * OpenAPI 3 document served at /docs. Authenticated endpoints require BOTH
 * headers issued by /auth/verify: `Authorization: Bearer <token>` and
 * `x-api-token: <api_token>` — that pairing is the default security below;
 * public auth endpoints opt out with `security: []`.
 */
export const openApiDocument: Record<string, any> = {
    openapi: "3.0.3",
    info: {
        title: `${appName} API`,
        version: "1.0.0",
        description:
            "Non-custodial Solana wallet backend — wallet-signature auth, chat, in-chat payments (SOL/USDC/USDT), " +
            "on-chain transaction verification, and realtime events over Socket.IO.\n\n" +
            "**Non-custodial:** the backend never stores mnemonics, seed phrases, or private keys. " +
            "Clients sign everything locally; the backend only verifies signatures and on-chain transfers.\n\n" +
            "**Socket.IO:** connect on the same host with `auth: { token, api_token }`. " +
            "Client events: `join_chat`, `leave_chat`, `typing`, `stop_typing`. " +
            "Server events: `new_message`, `message_edited`, `message_deleted`, `message_read`, " +
            "`payment_request`, `payment_updated`, `presence_updated`.",
    },
    servers: [{ url: "/api" }],
    tags: [
        { name: "Auth", description: "Wallet-signature authentication" },
        { name: "Users", description: "Profiles and user search" },
        { name: "Contacts", description: "Contacts, favorites, blocking" },
        { name: "Chats", description: "One-to-one conversations" },
        { name: "Messages", description: "Messaging, reactions, pins, read receipts" },
        { name: "Payments", description: "In-chat payment requests and verified transfers" },
        { name: "Transactions", description: "Verified on-chain transaction history" },
        { name: "Notifications", description: "In-app notifications" },
        { name: "Devices", description: "Push token registration" },
    ],
    components: {
        securitySchemes: {
            bearerAuth: {
                type: "http",
                scheme: "bearer",
                bearerFormat: "JWT",
                description: "Access token from /auth/verify or /auth/refresh",
            },
            apiToken: {
                type: "apiKey",
                in: "header",
                name: "x-api-token",
                description: "API token from /auth/verify or /auth/refresh (revoked by /auth/logout)",
            },
        },
        schemas,
    },
    security: [{ bearerAuth: [], apiToken: [] }],
    paths: {
        ...authPaths,
        ...userPaths,
        ...contactPaths,
        ...chatPaths,
        ...messagePaths,
        ...paymentPaths,
        ...transactionPaths,
        ...notificationPaths,
        ...devicePaths,
    },
};
