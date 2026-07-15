import {
    ref,
    ok,
    createdResponse,
    badRequest,
    unauthorized,
    forbidden,
    notFound,
    conflict,
    bodyJson,
    pathParam,
} from "@infra/swagger/helpers";

const paymentIdParam = pathParam("id", "Payment request id");

export const paymentPaths: Record<string, any> = {
    "/payments/request": {
        post: {
            tags: ["Payments"],
            summary: "Request money in a chat",
            description:
                "Creates a pending payment request (expires after PAYMENT_REQUEST_TTL_MINUTES) and drops a payment card message into the chat.",
            requestBody: bodyJson(
                {
                    type: "object",
                    required: ["chat_id", "amount", "token"],
                    properties: {
                        chat_id: { type: "string" },
                        amount: { type: "number", exclusiveMinimum: 0 },
                        token: { type: "string", enum: ["SOL", "USDC", "USDT"] },
                        note: { type: "string", maxLength: 200 },
                    },
                },
                { chat_id: "665f1c2ab79e2d0012345678", amount: 25, token: "USDC", note: "Lunch" },
            ),
            responses: {
                "201": createdResponse(ref("PaymentRequest")),
                "400": badRequest,
                "401": unauthorized,
                "403": forbidden,
                "404": notFound,
            },
        },
    },
    "/payments/send": {
        post: {
            tags: ["Payments"],
            summary: "Record a direct payment",
            description:
                "Non-custodial flow: the client builds, signs, and submits the transaction, then reports the signature. The backend verifies the transfer on-chain (sender signed, receiver credited with the amount) before recording it.",
            requestBody: bodyJson(
                {
                    type: "object",
                    required: ["chat_id", "signature", "amount", "token"],
                    properties: {
                        chat_id: { type: "string" },
                        signature: { type: "string", description: "Base58 transaction signature" },
                        amount: { type: "number", exclusiveMinimum: 0 },
                        token: { type: "string", enum: ["SOL", "USDC", "USDT"] },
                        note: { type: "string", maxLength: 200 },
                    },
                },
                {
                    chat_id: "665f1c2ab79e2d0012345678",
                    signature:
                        "5wHu1qwD5Nzq9d4kVoKKkYcxTWc2Aem2cvvhCPvx9Q7Wy4xg3PfMYjbSCcBQ8jyDgAQFV7nWQ6tW1Lu3AcDhrM1p",
                    amount: 25,
                    token: "USDC",
                    note: "Lunch",
                },
            ),
            responses: {
                "201": createdResponse(ref("Transaction")),
                "400": badRequest,
                "401": unauthorized,
                "403": forbidden,
                "404": notFound,
                "409": conflict,
            },
        },
    },
    "/payments/{id}": {
        get: {
            tags: ["Payments"],
            summary: "Get a payment request",
            description: "Parties only. Stale pending requests are lazily expired on read.",
            parameters: [paymentIdParam],
            responses: { "200": ok(ref("PaymentRequest")), "400": badRequest, "401": unauthorized, "404": notFound },
        },
    },
    "/payments/{id}/pay": {
        patch: {
            tags: ["Payments"],
            summary: "Settle a payment request (payer only)",
            description:
                "Verifies the reported transaction on-chain (payer → requester, exact token and at least the requested amount, block time after the request), records it, and atomically flips the request to paid.",
            parameters: [paymentIdParam],
            requestBody: bodyJson({
                type: "object",
                required: ["signature"],
                properties: { signature: { type: "string" } },
            }),
            responses: {
                "200": ok(ref("PaymentRequest")),
                "400": badRequest,
                "401": unauthorized,
                "403": forbidden,
                "404": notFound,
                "409": conflict,
            },
        },
    },
    "/payments/{id}/reject": {
        patch: {
            tags: ["Payments"],
            summary: "Reject a payment request (payer only)",
            parameters: [paymentIdParam],
            responses: {
                "200": ok(ref("PaymentRequest")),
                "400": badRequest,
                "401": unauthorized,
                "403": forbidden,
                "404": notFound,
            },
        },
    },
    "/payments/{id}/cancel": {
        patch: {
            tags: ["Payments"],
            summary: "Cancel a payment request (requester only)",
            parameters: [paymentIdParam],
            responses: {
                "200": ok(ref("PaymentRequest")),
                "400": badRequest,
                "401": unauthorized,
                "403": forbidden,
                "404": notFound,
            },
        },
    },
};
