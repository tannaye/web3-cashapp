import { PaymentRequestRepo } from "@adapters/repositories/PaymentRequestRepo";
import { paymentStatus } from "@domain/entities/PaymentRequest";
import { tokenSymbol } from "@domain/entities/Transaction";
import { clearCollections, connectTestMongo, disconnectTestMongo, newId } from "../helpers/mongo";
import { mockLogger } from "../helpers/mocks";

describe("PaymentRequestRepo", () => {
    const repo = new PaymentRequestRepo(mockLogger());

    beforeAll(connectTestMongo);
    afterAll(disconnectTestMongo);
    beforeEach(clearCollections);

    const seed = (expiresInMs: number) =>
        repo.createPaymentRequest({
            chat: newId(),
            requester: newId(),
            payer: newId(),
            amount: 25,
            token: tokenSymbol.USDC,
            status: paymentStatus.pending,
            expires_at: new Date(Date.now() + expiresInMs),
        });

    it("transition is an atomic compare-and-swap on status", async () => {
        const pr = await seed(60_000);

        const paid = await repo.transition(pr.id, paymentStatus.pending, paymentStatus.paid, {
            paid_at: new Date(),
        });
        expect(paid?.status).toBe(paymentStatus.paid);

        // Second actor loses the race: the request is no longer pending.
        const rejected = await repo.transition(pr.id, paymentStatus.pending, paymentStatus.rejected);
        expect(rejected).toBeNull();
        expect((await repo.getPaymentRequestById(pr.id))?.status).toBe(paymentStatus.paid);
    });

    it("listOverduePending returns only overdue pending requests", async () => {
        const overdue = await seed(-1000);
        await seed(60_000); // still valid
        const settled = await seed(-1000);
        await repo.transition(settled.id, paymentStatus.pending, paymentStatus.cancelled);

        const result = await repo.listOverduePending();

        expect(result.map(p => p.id)).toEqual([overdue.id]);
    });

    it("linkMessage attaches the chat message", async () => {
        const pr = await seed(60_000);
        const messageId = newId();

        await repo.linkMessage(pr.id, messageId);

        expect((await repo.getPaymentRequestById(pr.id))?.message).toBe(messageId);
    });
});
