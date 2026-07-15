import { Logger } from "@domain/types/Common";
import { TransactionRepositoryInterface } from "@domain/interfaces/repositories/TransactionRepositoryInterface";
import { Transaction } from "@domain/entities/Transaction";
import NotFoundError from "@domain/errors/NotFoundError";

export interface FetchTransactionRequest {
    user_id: string;
    signature: string;
}

export class FetchTransaction {
    constructor(
        private readonly logger: Logger,
        private readonly transactionRepo: TransactionRepositoryInterface,
    ) {}

    async execute(data: FetchTransactionRequest): Promise<Transaction> {
        this.logger.debug("Fetch Transaction Use Case");

        const transaction = await this.transactionRepo.getTransactionBySignature(data.signature);
        if (!transaction) throw new NotFoundError("Transaction not found");
        // Only the two parties may see the record.
        if (transaction.sender !== data.user_id && transaction.receiver !== data.user_id) {
            throw new NotFoundError("Transaction not found");
        }

        return new Transaction({
            ...transaction,
            direction: transaction.sender === data.user_id ? "sent" : "received",
        });
    }
}
