import { Logger } from "@domain/types/Common";
import { TransactionRepositoryInterface } from "@domain/interfaces/repositories/TransactionRepositoryInterface";
import { MessageRepositoryInterface } from "@domain/interfaces/repositories/MessageRepositoryInterface";
import { ChatRepositoryInterface } from "@domain/interfaces/repositories/ChatRepositoryInterface";
import { ContactRepositoryInterface } from "@domain/interfaces/repositories/ContactRepositoryInterface";
import { UserRepositoryInterface } from "@domain/interfaces/repositories/UserRepositoryInterface";
import { BlockchainServiceInterface } from "@domain/interfaces/services/BlockchainServiceInterface";
import { RealtimeServiceInterface } from "@domain/interfaces/services/RealtimeServiceInterface";
import { Transaction, tokenSymbol, transactionStatus } from "@domain/entities/Transaction";
import { notificationType } from "@domain/entities/Notification";
import { CreatePaymentMessage } from "@use-cases/payment/CreatePaymentMessage";
import { CreateNotification } from "@use-cases/notification/CreateNotification";
import { paymentTxMaxAgeMinutes } from "@infra/config/env";
import BadRequestError from "@domain/errors/BadRequestError";
import NotFoundError from "@domain/errors/NotFoundError";
import ForbiddenError from "@domain/errors/ForbiddenError";
import ConflictError from "@domain/errors/ConflictError";

export interface SendPaymentRequest {
    sender_id: string;
    chat_id: string;
    signature: string;
    token: tokenSymbol;
    amount: number;
    note?: string;
}

/**
 * Records a direct payment. The client has already built, signed, and
 * submitted the transaction on-chain — the backend verifies it actually
 * transferred `amount` of `token` to the chat partner, then records it and
 * drops a payment card into the chat.
 */
export class SendPayment {
    private readonly createPaymentMessage: CreatePaymentMessage;

    constructor(
        private readonly logger: Logger,
        private readonly transactionRepo: TransactionRepositoryInterface,
        private readonly chatRepo: ChatRepositoryInterface,
        private readonly contactRepo: ContactRepositoryInterface,
        private readonly userRepo: UserRepositoryInterface,
        private readonly blockchain: BlockchainServiceInterface,
        private readonly createNotification: CreateNotification,
        realtime: RealtimeServiceInterface,
        messageRepo: MessageRepositoryInterface,
    ) {
        // Close collaborator — instantiated here intentionally.
        this.createPaymentMessage = new CreatePaymentMessage(logger, messageRepo, chatRepo, contactRepo, realtime);
    }

    async execute(data: SendPaymentRequest): Promise<Transaction> {
        this.logger.debug("Send Payment Use Case");

        if (data.amount <= 0) throw new BadRequestError("Amount must be greater than zero");

        const chat = await this.chatRepo.getChatById(data.chat_id, data.sender_id);
        if (!chat) throw new NotFoundError("Chat not found");

        const receiverId = chat.participants.find(p => p !== data.sender_id)!;

        const [blockedByMe, blockedByThem] = await Promise.all([
            this.contactRepo.isBlocked(data.sender_id, receiverId),
            this.contactRepo.isBlocked(receiverId, data.sender_id),
        ]);
        if (blockedByMe) throw new BadRequestError("Unblock this user first");
        if (blockedByThem) throw new ForbiddenError("You cannot send money to this user");

        // Replay protection: an on-chain transaction backs at most one payment.
        const existing = await this.transactionRepo.getTransactionBySignature(data.signature);
        if (existing) throw new ConflictError("This transaction has already been recorded");

        const [sender, receiver] = await Promise.all([
            this.userRepo.getUserById(data.sender_id),
            this.userRepo.getUserById(receiverId),
        ]);
        if (!sender || !receiver) throw new NotFoundError("User not found");

        const verified = await this.blockchain.verifyTransfer({
            signature: data.signature,
            sender_address: sender.wallet_address,
            receiver_address: receiver.wallet_address,
            token: data.token,
            amount: data.amount,
        });

        const maxAgeMs = paymentTxMaxAgeMinutes * 60 * 1000;
        if (verified.block_time.getTime() < Date.now() - maxAgeMs) {
            throw new BadRequestError("Transaction is too old to record as a new payment");
        }

        let transaction: Transaction;
        try {
            transaction = await this.transactionRepo.createTransaction({
                signature: data.signature,
                sender: sender.id,
                receiver: receiver.id,
                sender_address: sender.wallet_address,
                receiver_address: receiver.wallet_address,
                token: data.token,
                amount: data.amount,
                status: transactionStatus.confirmed,
                explorer_url: this.blockchain.getExplorerUrl(data.signature),
                chat: chat.id,
                block_time: verified.block_time,
            });
        } catch (e) {
            // Duplicate key: a concurrent request recorded this signature first.
            if ((e as any)?.code === 11000) throw new ConflictError("This transaction has already been recorded");
            throw e;
        }

        await this.createPaymentMessage.execute({
            chat_id: chat.id,
            sender_id: data.sender_id,
            receiver_id: receiverId,
            text: data.note || `Sent ${data.amount} ${data.token}`,
            transaction: transaction.id,
        });

        this.logger.info("Payment recorded", {
            transaction: transaction.id,
            signature: data.signature,
            amount: data.amount,
            token: data.token,
        });

        // Best-effort: a failed notification must not fail the payment.
        await this.createNotification
            .execute({
                user_id: receiverId,
                type: notificationType.payment_received,
                title: "Payment received",
                body: `You received ${data.amount} ${data.token}${data.note ? ` — ${data.note}` : ""}`,
                data: { chat_id: chat.id, transaction_id: transaction.id, sender_id: data.sender_id },
            })
            .catch(e => this.logger.warn("Payment notification failed", { error: (e as Error).message }));

        return transaction;
    }
}
