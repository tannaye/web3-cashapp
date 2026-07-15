import { PayPaymentRequest } from "@use-cases/payment/PayPaymentRequest";
import { CreateNotification } from "@use-cases/notification/CreateNotification";
import { PaymentRequest, paymentStatus } from "@domain/entities/PaymentRequest";
import { Transaction, tokenSymbol, transactionStatus } from "@domain/entities/Transaction";
import { User, userRole, userStatus } from "@domain/entities/User";
import BadRequestError from "@domain/errors/BadRequestError";
import ForbiddenError from "@domain/errors/ForbiddenError";
import ConflictError from "@domain/errors/ConflictError";
import { mockCreateNotification, mockLogger, mockRealtime } from "../../../helpers/mocks";

const PAYER_ID = "aaaaaaaaaaaaaaaaaaaaaaaa";
const REQUESTER_ID = "bbbbbbbbbbbbbbbbbbbbbbbb";

const paymentRequest = (props: Partial<PaymentRequest> = {}): PaymentRequest =>
    new PaymentRequest({
        id: "cccccccccccccccccccccccc",
        created_at: new Date(Date.now() - 60_000),
        chat: "dddddddddddddddddddddddd",
        requester: REQUESTER_ID,
        payer: PAYER_ID,
        amount: 25,
        token: tokenSymbol.USDC,
        status: paymentStatus.pending,
        expires_at: new Date(Date.now() + 60 * 60_000),
        ...props,
    } as any);

const person = (id: string): User =>
    new User({
        id,
        created_at: new Date(),
        username: `user_${id.slice(0, 4)}`,
        display_name: "User",
        wallet_address: `wallet-${id}`,
        device_tokens: [],
        is_online: false,
        status: userStatus.active,
        role: userRole.user,
    } as any);

describe("PayPaymentRequest", () => {
    const paymentRequestRepo = {
        createPaymentRequest: jest.fn(),
        getPaymentRequestById: jest.fn(),
        listOverduePending: jest.fn(),
        linkMessage: jest.fn(),
        transition: jest.fn(),
    };
    const transactionRepo = {
        createTransaction: jest.fn(),
        getTransactionBySignature: jest.fn(),
        listTransactions: jest.fn(),
    };
    const contactRepo = { touchInteraction: jest.fn() } as any;
    const userRepo = { getUserById: jest.fn() } as any;
    const blockchain = { verifyTransfer: jest.fn(), getExplorerUrl: jest.fn().mockReturnValue("https://explorer/tx") };
    const realtime = mockRealtime();
    const createNotification = mockCreateNotification() as unknown as CreateNotification;

    const useCase = new PayPaymentRequest(
        mockLogger(),
        paymentRequestRepo,
        transactionRepo,
        contactRepo,
        userRepo,
        blockchain,
        createNotification,
        realtime,
    );

    const request = { user_id: PAYER_ID, payment_id: "cccccccccccccccccccccccc", signature: "5wHu1qwD" };

    beforeEach(() => {
        jest.clearAllMocks();
        blockchain.getExplorerUrl.mockReturnValue("https://explorer/tx");
        paymentRequestRepo.getPaymentRequestById.mockResolvedValue(paymentRequest());
        transactionRepo.getTransactionBySignature.mockResolvedValue(null);
        userRepo.getUserById.mockImplementation(async (id: string) => person(id));
        blockchain.verifyTransfer.mockResolvedValue({ block_time: new Date() });
        transactionRepo.createTransaction.mockResolvedValue(
            new Transaction({
                id: "eeeeeeeeeeeeeeeeeeeeeeee",
                created_at: new Date(),
                signature: request.signature,
                sender: PAYER_ID,
                receiver: REQUESTER_ID,
                sender_address: "a",
                receiver_address: "b",
                token: tokenSymbol.USDC,
                amount: 25,
                status: transactionStatus.confirmed,
                explorer_url: "https://explorer/tx",
            } as any),
        );
        paymentRequestRepo.transition.mockResolvedValue(paymentRequest({ status: paymentStatus.paid } as any));
    });

    it("verifies on-chain, records the transaction, and flips the request to paid", async () => {
        const res = await useCase.execute(request);

        expect(blockchain.verifyTransfer).toHaveBeenCalledWith(
            expect.objectContaining({
                sender_address: `wallet-${PAYER_ID}`,
                receiver_address: `wallet-${REQUESTER_ID}`,
                token: tokenSymbol.USDC,
                amount: 25,
            }),
        );
        expect(paymentRequestRepo.transition).toHaveBeenCalledWith(
            expect.any(String),
            paymentStatus.pending,
            paymentStatus.paid,
            expect.objectContaining({ transaction: "eeeeeeeeeeeeeeeeeeeeeeee" }),
        );
        expect(res.status).toBe(paymentStatus.paid);
        expect(realtime.emitToChat).toHaveBeenCalled();
    });

    it("only the designated payer may pay", async () => {
        await expect(useCase.execute({ ...request, user_id: REQUESTER_ID })).rejects.toThrow(ForbiddenError);
        expect(blockchain.verifyTransfer).not.toHaveBeenCalled();
    });

    it("expires stale pending requests instead of settling them", async () => {
        paymentRequestRepo.getPaymentRequestById.mockResolvedValue(
            paymentRequest({ expires_at: new Date(Date.now() - 1000) } as any),
        );

        await expect(useCase.execute(request)).rejects.toThrow("expired");
        expect(paymentRequestRepo.transition).toHaveBeenCalledWith(
            expect.any(String),
            paymentStatus.pending,
            paymentStatus.expired,
        );
    });

    it("rejects non-pending requests", async () => {
        paymentRequestRepo.getPaymentRequestById.mockResolvedValue(
            paymentRequest({ status: paymentStatus.rejected } as any),
        );

        await expect(useCase.execute(request)).rejects.toThrow(BadRequestError);
    });

    it("refuses an already-recorded signature (replay)", async () => {
        transactionRepo.getTransactionBySignature.mockResolvedValue({ id: "existing" });

        await expect(useCase.execute(request)).rejects.toThrow(ConflictError);
        expect(blockchain.verifyTransfer).not.toHaveBeenCalled();
    });

    it("refuses transfers that predate the request", async () => {
        blockchain.verifyTransfer.mockResolvedValue({ block_time: new Date(Date.now() - 60 * 60_000) });

        await expect(useCase.execute(request)).rejects.toThrow("predates");
        expect(transactionRepo.createTransaction).not.toHaveBeenCalled();
    });

    it("surfaces the double-settle race as a conflict", async () => {
        paymentRequestRepo.transition.mockResolvedValue(null);

        await expect(useCase.execute(request)).rejects.toThrow(ConflictError);
    });
});
