import { PaymentRequest, paymentStatus } from "@domain/entities/PaymentRequest";

/** Clock skew allowed when comparing on-chain block time against local timestamps. */
export const BLOCK_TIME_SKEW_MS = 5 * 60 * 1000;

export const paymentRequestExpired = (paymentRequest: PaymentRequest): boolean =>
    paymentRequest.status === paymentStatus.pending && paymentRequest.expires_at.getTime() < Date.now();
