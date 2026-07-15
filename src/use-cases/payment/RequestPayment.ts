import { Logger } from "@domain/types/Common";
import { PaymentRequestRepositoryInterface } from "@domain/interfaces/repositories/PaymentRequestRepositoryInterface";
import { MessageRepositoryInterface } from "@domain/interfaces/repositories/MessageRepositoryInterface";
import { ChatRepositoryInterface } from "@domain/interfaces/repositories/ChatRepositoryInterface";
import { ContactRepositoryInterface } from "@domain/interfaces/repositories/ContactRepositoryInterface";
import { RealtimeServiceInterface } from "@domain/interfaces/services/RealtimeServiceInterface";
import { realtimeEvents } from "@domain/types/RealtimeEvents";
import { PaymentRequest, paymentStatus } from "@domain/entities/PaymentRequest";
import { tokenSymbol } from "@domain/entities/Transaction";
import { notificationType } from "@domain/entities/Notification";
import { CreatePaymentMessage } from "@use-cases/payment/CreatePaymentMessage";
import { CreateNotification } from "@use-cases/notification/CreateNotification";
import { paymentRequestTtlMinutes } from "@infra/config/env";
import BadRequestError from "@domain/errors/BadRequestError";
import NotFoundError from "@domain/errors/NotFoundError";
import ForbiddenError from "@domain/errors/ForbiddenError";

export interface RequestPaymentRequest {
    requester_id: string;
    chat_id: string;
    amount: number;
    token: tokenSymbol;
    note?: string;
}

export class RequestPayment {
    private readonly createPaymentMessage: CreatePaymentMessage;

    constructor(
        private readonly logger: Logger,
        private readonly paymentRequestRepo: PaymentRequestRepositoryInterface,
        private readonly chatRepo: ChatRepositoryInterface,
        private readonly contactRepo: ContactRepositoryInterface,
        private readonly createNotification: CreateNotification,
        private readonly realtime: RealtimeServiceInterface,
        messageRepo: MessageRepositoryInterface,
    ) {
        // Close collaborator — instantiated here intentionally.
        this.createPaymentMessage = new CreatePaymentMessage(logger, messageRepo, chatRepo, contactRepo, realtime);
    }

    async execute(data: RequestPaymentRequest): Promise<PaymentRequest> {
        this.logger.debug("Request Payment Use Case");

        if (data.amount <= 0) throw new BadRequestError("Amount must be greater than zero");

        const chat = await this.chatRepo.getChatById(data.chat_id, data.requester_id);
        if (!chat) throw new NotFoundError("Chat not found");

        const payerId = chat.participants.find(p => p !== data.requester_id)!;

        const [blockedByMe, blockedByThem] = await Promise.all([
            this.contactRepo.isBlocked(data.requester_id, payerId),
            this.contactRepo.isBlocked(payerId, data.requester_id),
        ]);
        if (blockedByMe) throw new BadRequestError("Unblock this user first");
        if (blockedByThem) throw new ForbiddenError("You cannot request money from this user");

        const paymentRequest = await this.paymentRequestRepo.createPaymentRequest({
            chat: chat.id,
            requester: data.requester_id,
            payer: payerId,
            amount: data.amount,
            token: data.token,
            note: data.note,
            status: paymentStatus.pending,
            expires_at: new Date(Date.now() + paymentRequestTtlMinutes * 60 * 1000),
        });

        const message = await this.createPaymentMessage.execute({
            chat_id: chat.id,
            sender_id: data.requester_id,
            receiver_id: payerId,
            text: data.note || `Requested ${data.amount} ${data.token}`,
            payment_request: paymentRequest.id,
        });
        await this.paymentRequestRepo.linkMessage(paymentRequest.id, message.id);

        this.logger.info("Payment request created", {
            payment_request: paymentRequest.id,
            chat: chat.id,
            amount: data.amount,
            token: data.token,
        });

        this.realtime.emitToChat(chat.id, chat.participants, realtimeEvents.paymentRequest, {
            chat_id: chat.id,
            payment_request: { ...paymentRequest, message: message.id },
        });

        // Best-effort: a failed notification must not fail the request.
        await this.createNotification
            .execute({
                user_id: payerId,
                type: notificationType.payment_request,
                title: "Payment request",
                body: `Requested ${data.amount} ${data.token}${data.note ? ` — ${data.note}` : ""}`,
                data: { chat_id: chat.id, payment_request_id: paymentRequest.id, sender_id: data.requester_id },
            })
            .catch(e => this.logger.warn("Payment request notification failed", { error: (e as Error).message }));

        return new PaymentRequest({ ...paymentRequest, message: message.id });
    }
}
