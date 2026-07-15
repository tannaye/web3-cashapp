import { Logger } from "@domain/types/Common";
import { PaymentRequestRepositoryInterface } from "@domain/interfaces/repositories/PaymentRequestRepositoryInterface";
import { TransactionRepositoryInterface } from "@domain/interfaces/repositories/TransactionRepositoryInterface";
import { ContactRepositoryInterface } from "@domain/interfaces/repositories/ContactRepositoryInterface";
import { UserRepositoryInterface } from "@domain/interfaces/repositories/UserRepositoryInterface";
import { BlockchainServiceInterface } from "@domain/interfaces/services/BlockchainServiceInterface";
import { RealtimeServiceInterface } from "@domain/interfaces/services/RealtimeServiceInterface";
import { realtimeEvents } from "@domain/types/RealtimeEvents";
import { PaymentRequest, paymentStatus } from "@domain/entities/PaymentRequest";
import { transactionStatus } from "@domain/entities/Transaction";
import { notificationType } from "@domain/entities/Notification";
import { BLOCK_TIME_SKEW_MS, paymentRequestExpired } from "@use-cases/payment/PaymentRules";
import { CreateNotification } from "@use-cases/notification/CreateNotification";
import BadRequestError from "@domain/errors/BadRequestError";
import NotFoundError from "@domain/errors/NotFoundError";
import ForbiddenError from "@domain/errors/ForbiddenError";
import ConflictError from "@domain/errors/ConflictError";

export interface PayPaymentRequestRequest {
    user_id: string;
    payment_id: string;
    signature: string;
}

/**
 * Settles a pending payment request. The payer has already submitted the
 * transfer on-chain; the backend verifies payer → requester for the requested
 * amount/token, records the transaction, and atomically flips the request to paid.
 */
export class PayPaymentRequest {
    constructor(
        private readonly logger: Logger,
        private readonly paymentRequestRepo: PaymentRequestRepositoryInterface,
        private readonly transactionRepo: TransactionRepositoryInterface,
        private readonly contactRepo: ContactRepositoryInterface,
        private readonly userRepo: UserRepositoryInterface,
        private readonly blockchain: BlockchainServiceInterface,
        private readonly createNotification: CreateNotification,
        private readonly realtime: RealtimeServiceInterface,
    ) {}

    async execute(data: PayPaymentRequestRequest): Promise<PaymentRequest> {
        this.logger.debug("Pay Payment Request Use Case");

        const paymentRequest = await this.paymentRequestRepo.getPaymentRequestById(data.payment_id);
        if (!paymentRequest) throw new NotFoundError("Payment request not found");
        if (paymentRequest.payer !== data.user_id) {
            throw new ForbiddenError("Only the requested payer can pay this request");
        }

        if (paymentRequestExpired(paymentRequest)) {
            await this.paymentRequestRepo.transition(paymentRequest.id, paymentStatus.pending, paymentStatus.expired);
            throw new BadRequestError("This payment request has expired");
        }
        if (paymentRequest.status !== paymentStatus.pending) {
            throw new BadRequestError(`This payment request is ${paymentRequest.status}`);
        }

        // Replay protection: an on-chain transaction backs at most one payment.
        const existing = await this.transactionRepo.getTransactionBySignature(data.signature);
        if (existing) throw new ConflictError("This transaction has already been recorded");

        const [payer, requester] = await Promise.all([
            this.userRepo.getUserById(paymentRequest.payer),
            this.userRepo.getUserById(paymentRequest.requester),
        ]);
        if (!payer || !requester) throw new NotFoundError("User not found");

        const verified = await this.blockchain.verifyTransfer({
            signature: data.signature,
            sender_address: payer.wallet_address,
            receiver_address: requester.wallet_address,
            token: paymentRequest.token,
            amount: paymentRequest.amount,
        });

        // A transfer that predates the request can't be payment for it.
        if (verified.block_time.getTime() < paymentRequest.created_at.getTime() - BLOCK_TIME_SKEW_MS) {
            throw new BadRequestError("Transaction predates the payment request");
        }

        let transaction;
        try {
            transaction = await this.transactionRepo.createTransaction({
                signature: data.signature,
                sender: payer.id,
                receiver: requester.id,
                sender_address: payer.wallet_address,
                receiver_address: requester.wallet_address,
                token: paymentRequest.token,
                amount: paymentRequest.amount,
                status: transactionStatus.confirmed,
                explorer_url: this.blockchain.getExplorerUrl(data.signature),
                chat: paymentRequest.chat,
                payment_request: paymentRequest.id,
                block_time: verified.block_time,
            });
        } catch (e) {
            if ((e as any)?.code === 11000) throw new ConflictError("This transaction has already been recorded");
            throw e;
        }

        // Atomic pending → paid; a concurrent settle of the same request loses here.
        const paid = await this.paymentRequestRepo.transition(
            paymentRequest.id,
            paymentStatus.pending,
            paymentStatus.paid,
            {
                transaction: transaction.id,
                paid_at: new Date(),
            },
        );
        if (!paid) throw new ConflictError("This payment request was already processed");

        await Promise.all([
            this.contactRepo.touchInteraction(payer.id, requester.id),
            this.contactRepo.touchInteraction(requester.id, payer.id),
        ]);

        this.logger.info("Payment request paid", {
            payment_request: paid.id,
            transaction: transaction.id,
            signature: data.signature,
        });

        this.realtime.emitToChat(paid.chat, [paid.requester, paid.payer], realtimeEvents.paymentUpdated, {
            chat_id: paid.chat,
            payment_request: paid,
        });

        // Best-effort: a failed notification must not fail the settlement.
        await this.createNotification
            .execute({
                user_id: requester.id,
                type: notificationType.payment_received,
                title: "Payment received",
                body: `Your request for ${paymentRequest.amount} ${paymentRequest.token} was paid`,
                data: {
                    chat_id: paymentRequest.chat,
                    payment_request_id: paid.id,
                    transaction_id: transaction.id,
                    sender_id: payer.id,
                },
            })
            .catch(e => this.logger.warn("Payment notification failed", { error: (e as Error).message }));

        return paid;
    }
}
