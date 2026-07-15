import { Logger } from "@domain/types/Common";
import { PaymentRequestRepositoryInterface } from "@domain/interfaces/repositories/PaymentRequestRepositoryInterface";
import { RealtimeServiceInterface } from "@domain/interfaces/services/RealtimeServiceInterface";
import { realtimeEvents } from "@domain/types/RealtimeEvents";
import { PaymentRequest, paymentStatus } from "@domain/entities/PaymentRequest";
import { notificationType } from "@domain/entities/Notification";
import { paymentRequestExpired } from "@use-cases/payment/PaymentRules";
import { CreateNotification } from "@use-cases/notification/CreateNotification";
import BadRequestError from "@domain/errors/BadRequestError";
import NotFoundError from "@domain/errors/NotFoundError";
import ForbiddenError from "@domain/errors/ForbiddenError";

export interface RejectPaymentRequestRequest {
    user_id: string;
    payment_id: string;
}

export class RejectPaymentRequest {
    constructor(
        private readonly logger: Logger,
        private readonly paymentRequestRepo: PaymentRequestRepositoryInterface,
        private readonly createNotification: CreateNotification,
        private readonly realtime: RealtimeServiceInterface,
    ) {}

    async execute(data: RejectPaymentRequestRequest): Promise<PaymentRequest> {
        this.logger.debug("Reject Payment Request Use Case");

        const paymentRequest = await this.paymentRequestRepo.getPaymentRequestById(data.payment_id);
        if (!paymentRequest) throw new NotFoundError("Payment request not found");
        if (paymentRequest.payer !== data.user_id) {
            throw new ForbiddenError("Only the requested payer can reject this request");
        }

        if (paymentRequestExpired(paymentRequest)) {
            await this.paymentRequestRepo.transition(paymentRequest.id, paymentStatus.pending, paymentStatus.expired);
            throw new BadRequestError("This payment request has expired");
        }

        const rejected = await this.paymentRequestRepo.transition(
            paymentRequest.id,
            paymentStatus.pending,
            paymentStatus.rejected,
            { rejected_at: new Date() },
        );
        if (!rejected) throw new BadRequestError(`This payment request is ${paymentRequest.status}`);

        this.realtime.emitToChat(rejected.chat, [rejected.requester, rejected.payer], realtimeEvents.paymentUpdated, {
            chat_id: rejected.chat,
            payment_request: rejected,
        });

        // Best-effort: a failed notification must not fail the rejection.
        await this.createNotification
            .execute({
                user_id: paymentRequest.requester,
                type: notificationType.payment_rejected,
                title: "Payment request rejected",
                body: `Your request for ${paymentRequest.amount} ${paymentRequest.token} was rejected`,
                data: { chat_id: paymentRequest.chat, payment_request_id: rejected.id, sender_id: data.user_id },
            })
            .catch(e => this.logger.warn("Payment rejection notification failed", { error: (e as Error).message }));

        return rejected;
    }
}
