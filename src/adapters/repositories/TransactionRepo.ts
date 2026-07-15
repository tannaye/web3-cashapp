import { PipelineStage } from "mongoose";
import BaseRepository from "@adapters/repositories/BaseRepo";
import TransactionModel, { TransactionDocument } from "@infra/mongodb/models/Transaction";
import {
    ListTransactionsFilter,
    TransactionRepositoryInterface,
} from "@domain/interfaces/repositories/TransactionRepositoryInterface";
import { Transaction, TransactionProps } from "@domain/entities/Transaction";
import { Logger, PaginatedResult, RepoOptions } from "@domain/types/Common";
import { lookup, projectQuery, stringToObjectId, unwind } from "@adapters/repositories/Utils";

const COUNTERPARTY_FIELDS = ["-_id", "id", "username", "display_name", "wallet_address", "avatar"];

export class TransactionRepo extends BaseRepository<TransactionDocument> implements TransactionRepositoryInterface {
    constructor(private readonly logger: Logger) {
        super(TransactionModel);
    }

    async createTransaction(data: Omit<TransactionProps, "id" | "created_at" | "updated_at">): Promise<Transaction> {
        const created = await this.create({
            ...data,
            sender: stringToObjectId(data.sender),
            receiver: stringToObjectId(data.receiver),
            chat: data.chat ? stringToObjectId(data.chat) : null,
            payment_request: data.payment_request ? stringToObjectId(data.payment_request) : null,
        });
        return new Transaction(created as any);
    }

    async getTransactionBySignature(signature: string, options?: RepoOptions): Promise<Transaction | null> {
        const transaction = await this.findOne({ signature }, options);
        return transaction ? new Transaction(transaction as any) : null;
    }

    async listTransactions(
        userId: string,
        filter: ListTransactionsFilter,
        options?: RepoOptions,
    ): Promise<PaginatedResult<Transaction>> {
        options = options ?? {};
        const viewer = stringToObjectId(userId);

        const match: Record<string, any> = { deleted: false };
        if (filter.direction === "sent") match.sender = viewer;
        else if (filter.direction === "received") match.receiver = viewer;
        else match.$or = [{ sender: viewer }, { receiver: viewer }];
        if (filter.token) match.token = filter.token;

        const prevPipeline: PipelineStage[] = [
            { $match: match },
            {
                $addFields: {
                    direction: { $cond: [{ $eq: ["$sender", viewer] }, "sent", "received"] },
                    counterparty: { $cond: [{ $eq: ["$sender", viewer] }, "$receiver", "$sender"] },
                },
            },
        ];

        options.projection = projectQuery(
            "id",
            "signature",
            "sender",
            "receiver",
            "sender_address",
            "receiver_address",
            "token",
            "amount",
            "status",
            "explorer_url",
            "chat",
            "payment_request",
            "block_time",
            "direction",
            "counterparty",
            "created_at",
        );
        if (!options.sort) options.sort = { created_at: -1 };

        // Join the counterparty's public profile after pagination (inside the facet).
        const facetPipeline: PipelineStage.FacetPipelineStage[] = [
            lookup({
                lk: "counterparty",
                fk: "_id",
                as: "counterparty_user",
                coll: "users",
                projection: COUNTERPARTY_FIELDS,
            }),
            unwind("counterparty_user"),
        ];

        const result = await this.paginate(prevPipeline, facetPipeline, options);
        return {
            ...result,
            data: result.data.map(t => new Transaction(t as any)),
        } as unknown as PaginatedResult<Transaction>;
    }
}
