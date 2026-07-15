import { PaymentRequest, PaymentRequestProps, paymentStatus } from "@domain/entities/PaymentRequest";
import { RepoOptions } from "@domain/types/Common";

export interface PaymentRequestRepositoryInterface {
    createPaymentRequest(data: Omit<PaymentRequestProps, "id" | "created_at" | "updated_at">): Promise<PaymentRequest>;
    getPaymentRequestById(id: string, options?: RepoOptions): Promise<PaymentRequest | null>;
    /** Pending requests whose expiry has passed (for the expiry sweep job). */
    listOverduePending(limit?: number): Promise<PaymentRequest[]>;
    /** Links the chat message rendered for this payment request. */
    linkMessage(id: string, messageId: string): Promise<void>;
    /**
     * Atomically moves the request from `from` to `to`, applying `extra` fields.
     * Returns null when the request is no longer in `from` (guards double-pay races).
     */
    transition(
        id: string,
        from: paymentStatus,
        to: paymentStatus,
        extra?: Partial<PaymentRequestProps>,
    ): Promise<PaymentRequest | null>;
}
