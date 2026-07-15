import { Logger, PaginatedResult } from "@domain/types/Common";
import { TransactionRepositoryInterface } from "@domain/interfaces/repositories/TransactionRepositoryInterface";
import { Transaction, tokenSymbol, transactionDirection } from "@domain/entities/Transaction";

export interface FetchTransactionsRequest {
    user_id: string;
    direction?: transactionDirection;
    token?: tokenSymbol;
    page?: number;
    limit?: number;
}

export class FetchTransactions {
    constructor(
        private readonly logger: Logger,
        private readonly transactionRepo: TransactionRepositoryInterface,
    ) {}

    async execute(data: FetchTransactionsRequest): Promise<PaginatedResult<Transaction>> {
        this.logger.debug("Fetch Transactions Use Case");

        return this.transactionRepo.listTransactions(
            data.user_id,
            { direction: data.direction, token: data.token },
            { pagination: { page: data.page || 1, limit: data.limit || 20 } },
        );
    }
}
