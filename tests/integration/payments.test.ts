import request from "supertest";
import {
    BlockchainServiceInterface,
    VerifyTransferParams,
} from "@domain/interfaces/services/BlockchainServiceInterface";
import BadRequestError from "@domain/errors/BadRequestError";
import { authed, createTestApp, createWallet, signIn, SessionTokens, TestApp } from "../helpers/testApp";

/** Deterministic on-chain stub: signatures containing "bad" fail verification. */
const fakeBlockchain: BlockchainServiceInterface = {
    verifyTransfer: async (params: VerifyTransferParams) => {
        if (params.signature.includes("bad")) throw new BadRequestError("Transaction not found on chain");
        return { ...params, slot: 1, block_time: new Date() };
    },
    getExplorerUrl: signature => `https://explorer.solana.com/tx/${signature}`,
};

// Suffixes must stay within the base58 alphabet (no 0, O, I, l) or the
// signature validator rejects them before the use case runs.
const sig = (suffix: string): string => "5wHu1qwD5Nzq9d4kVoKK".repeat(3) + suffix;

describe("Payments API", () => {
    let testApp: TestApp;
    let requester: { user: any; tokens: SessionTokens };
    let payer: { user: any; tokens: SessionTokens };
    let chatId: string;

    beforeAll(async () => {
        testApp = await createTestApp(container => container.registerInstance("Blockchain", fakeBlockchain));
        requester = await signIn(testApp.app, createWallet());
        payer = await signIn(testApp.app, createWallet());

        const chat = await authed(request(testApp.app).post("/api/chats"), requester.tokens).send({
            user_id: payer.user.id,
        });
        chatId = chat.body.data.id;
    });
    afterAll(() => testApp.stop());

    const createRequest = async () => {
        const res = await authed(request(testApp.app).post("/api/payments/request"), requester.tokens).send({
            chat_id: chatId,
            amount: 25,
            token: "USDC",
            note: "Lunch",
        });
        expect(res.status).toBe(201);
        return res.body.data;
    };

    it("request → pay: verifies on-chain, records the transaction, drops chat cards", async () => {
        const pr = await createRequest();
        expect(pr.status).toBe("pending");
        expect(pr.message).toBeTruthy();

        const paid = await authed(request(testApp.app).patch(`/api/payments/${pr.id}/pay`), payer.tokens).send({
            signature: sig("paidx"),
        });
        expect(paid.status).toBe(200);
        expect(paid.body.data.status).toBe("paid");
        expect(paid.body.data.transaction).toBeTruthy();

        // The payment card in the chat carries the live request state.
        const messages = await authed(request(testApp.app).get(`/api/messages/${chatId}`), requester.tokens);
        const card = messages.body.data.data.find((m: any) => m.payment_request === pr.id);
        expect(card.type).toBe("payment");
        expect(card.payment_request_data.status).toBe("paid");

        // And the transaction shows up in history with direction resolved.
        const history = await authed(request(testApp.app).get("/api/transactions"), payer.tokens);
        expect(history.body.data.data[0].direction).toBe("sent");
        expect(history.body.data.data[0].counterparty_user.id).toBe(requester.user.id);
    });

    it("only the payer can pay; only the requester can cancel", async () => {
        const pr = await createRequest();

        expect(
            (
                await authed(request(testApp.app).patch(`/api/payments/${pr.id}/pay`), requester.tokens).send({
                    signature: sig("seffx"),
                })
            ).status,
        ).toBe(403);
        expect((await authed(request(testApp.app).patch(`/api/payments/${pr.id}/cancel`), payer.tokens)).status).toBe(
            403,
        );

        const cancelled = await authed(request(testApp.app).patch(`/api/payments/${pr.id}/cancel`), requester.tokens);
        expect(cancelled.body.data.status).toBe("cancelled");
    });

    it("a signature can back at most one payment (replay → 409)", async () => {
        const pr = await createRequest();
        const signature = sig("reusx");

        await authed(request(testApp.app).patch(`/api/payments/${pr.id}/pay`), payer.tokens).send({ signature });

        const second = await createRequest();
        const replay = await authed(request(testApp.app).patch(`/api/payments/${second.id}/pay`), payer.tokens).send({
            signature,
        });
        expect(replay.status).toBe(409);
    });

    it("failed on-chain verification rejects the payment and leaves it pending", async () => {
        const pr = await createRequest();

        const res = await authed(request(testApp.app).patch(`/api/payments/${pr.id}/pay`), payer.tokens).send({
            signature: sig("xbadx"),
        });
        expect(res.status).toBe(400);

        const reloaded = await authed(request(testApp.app).get(`/api/payments/${pr.id}`), payer.tokens);
        expect(reloaded.body.data.status).toBe("pending");
    });

    it("direct send records a verified transaction and a chat card", async () => {
        const res = await authed(request(testApp.app).post("/api/payments/send"), payer.tokens).send({
            chat_id: chatId,
            signature: sig("sendx"),
            amount: 5,
            token: "SOL",
            note: "gift",
        });
        expect(res.status).toBe(201);
        expect(res.body.data.explorer_url).toContain(res.body.data.signature);

        const messages = await authed(request(testApp.app).get(`/api/messages/${chatId}`), requester.tokens);
        const card = messages.body.data.data.find((m: any) => m.transaction === res.body.data.id);
        expect(card.transaction_data.amount).toBe(5);
    });

    it("reject flow notifies the requester's notification feed", async () => {
        const pr = await createRequest();

        await authed(request(testApp.app).patch(`/api/payments/${pr.id}/reject`), payer.tokens);

        const feed = await authed(request(testApp.app).get("/api/notifications"), requester.tokens);
        expect(feed.body.data.unread).toBeGreaterThan(0);
        expect(feed.body.data.notifications.data.some((n: any) => n.type === "payment_rejected")).toBe(true);
    });
});
