import { Logger } from "@domain/types/Common";
import { PaymentRequestRepositoryInterface } from "@domain/interfaces/repositories/PaymentRequestRepositoryInterface";
import { PaymentRequest, paymentStatus } from "@domain/entities/PaymentRequest";
import { paymentRequestExpired } from "@use-cases/payment/PaymentRules";
import NotFoundError from "@domain/errors/NotFoundError";

export interface FetchPaymentRequestRequest {
    user_id: string;
    payment_id: string;
}

export class FetchPaymentRequest {
    constructor(
        private readonly logger: Logger,
        private readonly paymentRequestRepo: PaymentRequestRepositoryInterface,
    ) {}

    async execute(data: FetchPaymentRequestRequest): Promise<PaymentRequest> {
        this.logger.debug("Fetch Payment Request Use Case");

        const paymentRequest = await this.paymentRequestRepo.getPaymentRequestById(data.payment_id);
        if (!paymentRequest) throw new NotFoundError("Payment request not found");
        if (paymentRequest.requester !== data.user_id && paymentRequest.payer !== data.user_id) {
            throw new NotFoundError("Payment request not found");
        }

        // Lazily expire stale pending requests on read.
        if (paymentRequestExpired(paymentRequest)) {
            const expired = await this.paymentRequestRepo.transition(
                paymentRequest.id,
                paymentStatus.pending,
                paymentStatus.expired,
            );
            if (expired) return expired;
        }

        return paymentRequest;
    }
}
