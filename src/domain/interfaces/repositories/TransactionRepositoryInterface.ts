import { Transaction, TransactionProps, tokenSymbol, transactionDirection } from "@domain/entities/Transaction";
import { PaginatedResult, RepoOptions } from "@domain/types/Common";

export interface ListTransactionsFilter {
    direction?: transactionDirection;
    token?: tokenSymbol;
}

export interface TransactionRepositoryInterface {
    createTransaction(data: Omit<TransactionProps, "id" | "created_at" | "updated_at">): Promise<Transaction>;
    getTransactionBySignature(signature: string, options?: RepoOptions): Promise<Transaction | null>;
    /** Lists a user's transactions, newest first, with direction and counterparty resolved. */
    listTransactions(
        userId: string,
        filter: ListTransactionsFilter,
        options?: RepoOptions,
    ): Promise<PaginatedResult<Transaction>>;
}
