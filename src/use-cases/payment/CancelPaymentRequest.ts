import { Logger } from "@domain/types/Common";
import { PaymentRequestRepositoryInterface } from "@domain/interfaces/repositories/PaymentRequestRepositoryInterface";
import { RealtimeServiceInterface } from "@domain/interfaces/services/RealtimeServiceInterface";
import { realtimeEvents } from "@domain/types/RealtimeEvents";
import { PaymentRequest, paymentStatus } from "@domain/entities/PaymentRequest";
import { paymentRequestExpired } from "@use-cases/payment/PaymentRules";
import BadRequestError from "@domain/errors/BadRequestError";
import NotFoundError from "@domain/errors/NotFoundError";
import ForbiddenError from "@domain/errors/ForbiddenError";

export interface CancelPaymentRequestRequest {
    user_id: string;
    payment_id: string;
}

export class CancelPaymentRequest {
    constructor(
        private readonly logger: Logger,
        private readonly paymentRequestRepo: PaymentRequestRepositoryInterface,
        private readonly realtime: RealtimeServiceInterface,
    ) {}

    async execute(data: CancelPaymentRequestRequest): Promise<PaymentRequest> {
        this.logger.debug("Cancel Payment Request Use Case");

        const paymentRequest = await this.paymentRequestRepo.getPaymentRequestById(data.payment_id);
        if (!paymentRequest) throw new NotFoundError("Payment request not found");
        if (paymentRequest.requester !== data.user_id) {
            throw new ForbiddenError("Only the requester can cancel this request");
        }

        if (paymentRequestExpired(paymentRequest)) {
            await this.paymentRequestRepo.transition(paymentRequest.id, paymentStatus.pending, paymentStatus.expired);
            throw new BadRequestError("This payment request has expired");
        }

        const cancelled = await this.paymentRequestRepo.transition(
            paymentRequest.id,
            paymentStatus.pending,
            paymentStatus.cancelled,
            { cancelled_at: new Date() },
        );
        if (!cancelled) throw new BadRequestError(`This payment request is ${paymentRequest.status}`);

        this.realtime.emitToChat(
            cancelled.chat,
            [cancelled.requester, cancelled.payer],
            realtimeEvents.paymentUpdated,
            { chat_id: cancelled.chat, payment_request: cancelled },
        );

        return cancelled;
    }
}
