import { Logger, PaginatedResult } from "@domain/types/Common";
import { Transaction, tokenSymbol, transactionDirection } from "@domain/entities/Transaction";
import { FetchTransactions } from "@use-cases/transaction/FetchTransactions";
import { FetchTransaction } from "@use-cases/transaction/FetchTransaction";
import { HttpRequest } from "@adapters/controllers/interfaces/HttpRequest";
import { HttpResponse } from "@adapters/controllers/interfaces/HttpResponse";
import { AuthenticateResponse } from "@use-cases/auth/Authenticate";
import { handleError, success, badRequest } from "@adapters/controllers/helpers/http";
import { TransactionValidator } from "@adapters/validators/TransactionValidator";

export class TransactionController {
    constructor(
        private readonly logger: Logger,
        private readonly fetchTransactionsUseCase: FetchTransactions,
        private readonly fetchTransactionUseCase: FetchTransaction,
    ) {}

    /**
     * Lists the caller's transactions, newest first, with direction and the
     * counterparty's public profile resolved.
     *
     * @param req - Query params: `direction` (sent|received), `token` (SOL|USDC|USDT), `page`, `limit`
     * @returns 200 with `PaginatedResult<Transaction>`
     */
    async fetchTransactions(
        req: HttpRequest<
            undefined,
            undefined,
            undefined,
            { direction?: string; token?: string; page?: string; limit?: string },
            AuthenticateResponse
        >,
    ): Promise<HttpResponse<PaginatedResult<Transaction> | Error>> {
        try {
            const error = TransactionValidator.validateList(req.query);
            if (error) return badRequest(error);

            const result = await this.fetchTransactionsUseCase.execute({
                user_id: req.user!.id,
                direction: req.query?.direction as transactionDirection | undefined,
                token: req.query?.token as tokenSymbol | undefined,
                page: req.query?.page ? Number(req.query.page) : undefined,
                limit: req.query?.limit ? Number(req.query.limit) : undefined,
            });

            return success(result);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Returns a single transaction by its on-chain signature (parties only).
     *
     * @param req - Route param `signature`
     * @returns 200 with the `Transaction`, or 404 if missing / not a party
     */
    async fetchTransaction(
        req: HttpRequest<undefined, { signature: string }, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<Transaction | Error>> {
        try {
            const error = TransactionValidator.validateSignature(req.params);
            if (error) return badRequest(error);

            const transaction = await this.fetchTransactionUseCase.execute({
                user_id: req.user!.id,
                signature: req.params!.signature,
            });

            return success(transaction);
        } catch (e) {
            return handleError(e);
        }
    }
}
