import { Logger } from "@domain/types/Common";
import { PaymentRequestRepositoryInterface } from "@domain/interfaces/repositories/PaymentRequestRepositoryInterface";
import { RealtimeServiceInterface } from "@domain/interfaces/services/RealtimeServiceInterface";
import { realtimeEvents } from "@domain/types/RealtimeEvents";
import { paymentStatus } from "@domain/entities/PaymentRequest";

export interface ExpirePaymentRequestsResponse {
    expired: number;
}

/**
 * Sweeps overdue pending payment requests to `expired`. Runs on a schedule
 * (BullMQ) so requests expire proactively, not just when someone reads them.
 * Each transition is the same atomic guard used everywhere — a request paid
 * between the query and the sweep simply loses the race and is skipped.
 */
export class ExpirePaymentRequests {
    constructor(
        private readonly logger: Logger,
        private readonly paymentRequestRepo: PaymentRequestRepositoryInterface,
        private readonly realtime: RealtimeServiceInterface,
    ) {}

    async execute(): Promise<ExpirePaymentRequestsResponse> {
        this.logger.debug("Expire Payment Requests Use Case");

        const overdue = await this.paymentRequestRepo.listOverduePending();

        let expired = 0;
        for (const paymentRequest of overdue) {
            const result = await this.paymentRequestRepo.transition(
                paymentRequest.id,
                paymentStatus.pending,
                paymentStatus.expired,
            );
            if (!result) continue;

            expired++;
            this.realtime.emitToChat(result.chat, [result.requester, result.payer], realtimeEvents.paymentUpdated, {
                chat_id: result.chat,
                payment_request: result,
            });
        }

        if (expired > 0) this.logger.info("Expired payment requests", { expired });
        return { expired };
    }
}
