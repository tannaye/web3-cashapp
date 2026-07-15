import {
    ref,
    ok,
    badRequest,
    unauthorized,
    notFound,
    paginated,
    pageParams,
    pathParam,
    queryParam,
} from "@infra/swagger/helpers";

export const transactionPaths: Record<string, any> = {
    "/transactions": {
        get: {
            tags: ["Transactions"],
            summary: "List my transactions",
            description:
                "Metadata cache of verified on-chain transfers — the blockchain is the source of truth (see explorer_url). Direction and counterparty are resolved for the caller.",
            parameters: [
                queryParam("direction", "Filter by my role", { type: "string", enum: ["sent", "received"] }),
                queryParam("token", "Filter by asset", { type: "string", enum: ["SOL", "USDC", "USDT"] }),
                ...pageParams,
            ],
            responses: { "200": ok(paginated(ref("Transaction"))), "400": badRequest, "401": unauthorized },
        },
    },
    "/transactions/{signature}": {
        get: {
            tags: ["Transactions"],
            summary: "Get a transaction by on-chain signature",
            description: "Only the sender or receiver may view the record.",
            parameters: [pathParam("signature", "Base58 transaction signature", { type: "string" })],
            responses: { "200": ok(ref("Transaction")), "400": badRequest, "401": unauthorized, "404": notFound },
        },
    },
};
