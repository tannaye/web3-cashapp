import { ExpirePaymentRequests } from "@use-cases/payment/ExpirePaymentRequests";
import { PaymentRequest, paymentStatus } from "@domain/entities/PaymentRequest";
import { tokenSymbol } from "@domain/entities/Transaction";
import { realtimeEvents } from "@domain/types/RealtimeEvents";
import { mockLogger, mockRealtime } from "../../../helpers/mocks";

const overdue = (id: string): PaymentRequest =>
    new PaymentRequest({
        id,
        created_at: new Date(),
        chat: "dddddddddddddddddddddddd",
        requester: "aaaaaaaaaaaaaaaaaaaaaaaa",
        payer: "bbbbbbbbbbbbbbbbbbbbbbbb",
        amount: 5,
        token: tokenSymbol.SOL,
        status: paymentStatus.pending,
        expires_at: new Date(Date.now() - 1000),
    } as any);

describe("ExpirePaymentRequests", () => {
    const paymentRequestRepo = {
        createPaymentRequest: jest.fn(),
        getPaymentRequestById: jest.fn(),
        listOverduePending: jest.fn(),
        linkMessage: jest.fn(),
        transition: jest.fn(),
    };
    const realtime = mockRealtime();
    const useCase = new ExpirePaymentRequests(mockLogger(), paymentRequestRepo, realtime);

    beforeEach(() => jest.clearAllMocks());

    it("expires every overdue pending request and notifies both parties", async () => {
        paymentRequestRepo.listOverduePending.mockResolvedValue([overdue("1".repeat(24)), overdue("2".repeat(24))]);
        paymentRequestRepo.transition.mockImplementation(
            async (id: string) => new PaymentRequest({ ...overdue(id), status: paymentStatus.expired } as any),
        );

        const res = await useCase.execute();

        expect(res.expired).toBe(2);
        expect(paymentRequestRepo.transition).toHaveBeenCalledTimes(2);
        expect(realtime.emitToChat).toHaveBeenCalledTimes(2);
        expect(realtime.emitToChat).toHaveBeenCalledWith(
            expect.any(String),
            expect.any(Array),
            realtimeEvents.paymentUpdated,
            expect.objectContaining({ payment_request: expect.anything() }),
        );
    });

    it("skips requests that lost the race (paid between query and sweep)", async () => {
        paymentRequestRepo.listOverduePending.mockResolvedValue([overdue("1".repeat(24))]);
        paymentRequestRepo.transition.mockResolvedValue(null);

        const res = await useCase.execute();

        expect(res.expired).toBe(0);
        expect(realtime.emitToChat).not.toHaveBeenCalled();
    });
});
