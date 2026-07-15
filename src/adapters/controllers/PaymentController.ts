import { Logger } from "@domain/types/Common";
import { PaymentRequest } from "@domain/entities/PaymentRequest";
import { Transaction, tokenSymbol } from "@domain/entities/Transaction";
import { RequestPayment } from "@use-cases/payment/RequestPayment";
import { SendPayment } from "@use-cases/payment/SendPayment";
import { PayPaymentRequest } from "@use-cases/payment/PayPaymentRequest";
import { RejectPaymentRequest } from "@use-cases/payment/RejectPaymentRequest";
import { CancelPaymentRequest } from "@use-cases/payment/CancelPaymentRequest";
import { FetchPaymentRequest } from "@use-cases/payment/FetchPaymentRequest";
import { HttpRequest } from "@adapters/controllers/interfaces/HttpRequest";
import { HttpResponse } from "@adapters/controllers/interfaces/HttpResponse";
import { AuthenticateResponse } from "@use-cases/auth/Authenticate";
import { handleError, success, created, badRequest } from "@adapters/controllers/helpers/http";
import { PaymentValidator } from "@adapters/validators/PaymentValidator";

export class PaymentController {
    constructor(
        private readonly logger: Logger,
        private readonly requestPaymentUseCase: RequestPayment,
        private readonly sendPaymentUseCase: SendPayment,
        private readonly payPaymentRequestUseCase: PayPaymentRequest,
        private readonly rejectPaymentRequestUseCase: RejectPaymentRequest,
        private readonly cancelPaymentRequestUseCase: CancelPaymentRequest,
        private readonly fetchPaymentRequestUseCase: FetchPaymentRequest,
    ) {}

    /**
     * Creates a payment request in a chat (asks the other participant for money).
     *
     * @param req - Body: `chat_id`, `amount`, `token` (SOL|USDC|USDT), optional `note`
     * @returns 201 with the pending `PaymentRequest` (linked chat message included)
     */
    async requestPayment(
        req: HttpRequest<
            { chat_id: string; amount: number; token: tokenSymbol; note?: string },
            undefined,
            undefined,
            undefined,
            AuthenticateResponse
        >,
    ): Promise<HttpResponse<PaymentRequest | Error>> {
        try {
            const error = PaymentValidator.validateRequest(req.body);
            if (error) return badRequest(error);

            const paymentRequest = await this.requestPaymentUseCase.execute({
                requester_id: req.user!.id,
                chat_id: req.body!.chat_id,
                amount: Number(req.body!.amount),
                token: req.body!.token,
                note: req.body!.note,
            });

            return created(paymentRequest);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Records a direct payment the client already submitted on-chain.
     * The backend verifies the transfer before recording it.
     *
     * @param req - Body: `chat_id`, `signature`, `amount`, `token`, optional `note`
     * @returns 201 with the confirmed `Transaction`, or 409 if the signature was already recorded
     */
    async sendPayment(
        req: HttpRequest<
            { chat_id: string; signature: string; amount: number; token: tokenSymbol; note?: string },
            undefined,
            undefined,
            undefined,
            AuthenticateResponse
        >,
    ): Promise<HttpResponse<Transaction | Error>> {
        try {
            const error = PaymentValidator.validateSend(req.body);
            if (error) return badRequest(error);

            const transaction = await this.sendPaymentUseCase.execute({
                sender_id: req.user!.id,
                chat_id: req.body!.chat_id,
                signature: req.body!.signature,
                amount: Number(req.body!.amount),
                token: req.body!.token,
                note: req.body!.note,
            });

            return created(transaction);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Settles a payment request with an on-chain transaction (payer only).
     *
     * @param req - Route param `id`; body must contain `signature`
     * @returns 200 with the paid `PaymentRequest`
     */
    async payPaymentRequest(
        req: HttpRequest<{ signature: string }, { id: string }, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<PaymentRequest | Error>> {
        try {
            const error = PaymentValidator.validatePaymentId(req.params) || PaymentValidator.validatePay(req.body);
            if (error) return badRequest(error);

            const paymentRequest = await this.payPaymentRequestUseCase.execute({
                user_id: req.user!.id,
                payment_id: req.params!.id,
                signature: req.body!.signature,
            });

            return success(paymentRequest);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Rejects a pending payment request (payer only).
     *
     * @param req - Route param `id`
     * @returns 200 with the rejected `PaymentRequest`
     */
    async rejectPaymentRequest(
        req: HttpRequest<undefined, { id: string }, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<PaymentRequest | Error>> {
        try {
            const error = PaymentValidator.validatePaymentId(req.params);
            if (error) return badRequest(error);

            const paymentRequest = await this.rejectPaymentRequestUseCase.execute({
                user_id: req.user!.id,
                payment_id: req.params!.id,
            });

            return success(paymentRequest);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Cancels a pending payment request (requester only).
     *
     * @param req - Route param `id`
     * @returns 200 with the cancelled `PaymentRequest`
     */
    async cancelPaymentRequest(
        req: HttpRequest<undefined, { id: string }, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<PaymentRequest | Error>> {
        try {
            const error = PaymentValidator.validatePaymentId(req.params);
            if (error) return badRequest(error);

            const paymentRequest = await this.cancelPaymentRequestUseCase.execute({
                user_id: req.user!.id,
                payment_id: req.params!.id,
            });

            return success(paymentRequest);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Returns a payment request the caller participates in (lazy-expires stale ones).
     *
     * @param req - Route param `id`
     * @returns 200 with the `PaymentRequest`
     */
    async fetchPaymentRequest(
        req: HttpRequest<undefined, { id: string }, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<PaymentRequest | Error>> {
        try {
            const error = PaymentValidator.validatePaymentId(req.params);
            if (error) return badRequest(error);

            const paymentRequest = await this.fetchPaymentRequestUseCase.execute({
                user_id: req.user!.id,
                payment_id: req.params!.id,
            });

            return success(paymentRequest);
        } catch (e) {
            return handleError(e);
        }
    }
}
