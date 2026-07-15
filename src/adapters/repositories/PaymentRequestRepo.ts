import BaseRepository from "@adapters/repositories/BaseRepo";
import PaymentRequestModel, { PaymentRequestDocument } from "@infra/mongodb/models/PaymentRequest";
import { PaymentRequestRepositoryInterface } from "@domain/interfaces/repositories/PaymentRequestRepositoryInterface";
import { PaymentRequest, PaymentRequestProps, paymentStatus } from "@domain/entities/PaymentRequest";
import { Logger, RepoOptions } from "@domain/types/Common";
import { stringToObjectId } from "@adapters/repositories/Utils";

export class PaymentRequestRepo
    extends BaseRepository<PaymentRequestDocument>
    implements PaymentRequestRepositoryInterface
{
    constructor(private readonly logger: Logger) {
        super(PaymentRequestModel);
    }

    async createPaymentRequest(
        data: Omit<PaymentRequestProps, "id" | "created_at" | "updated_at">,
    ): Promise<PaymentRequest> {
        const created = await this.create({
            ...data,
            chat: stringToObjectId(data.chat),
            requester: stringToObjectId(data.requester),
            payer: stringToObjectId(data.payer),
            message: data.message ? stringToObjectId(data.message) : null,
            transaction: data.transaction ? stringToObjectId(data.transaction) : null,
        });
        return new PaymentRequest(created as any);
    }

    async getPaymentRequestById(id: string, options?: RepoOptions): Promise<PaymentRequest | null> {
        const paymentRequest = await this.findById(id, options);
        return paymentRequest ? new PaymentRequest(paymentRequest as any) : null;
    }

    async listOverduePending(limit = 200): Promise<PaymentRequest[]> {
        const overdue = await this.find(
            { status: paymentStatus.pending, expires_at: { $lt: new Date() } },
            { limit, sort: { expires_at: 1 } },
        );
        return overdue.map(pr => new PaymentRequest(pr as any));
    }

    async linkMessage(id: string, messageId: string): Promise<void> {
        await this.getModel().updateOne(
            { _id: stringToObjectId(id), deleted: false },
            { $set: { message: stringToObjectId(messageId) } },
        );
    }

    async transition(
        id: string,
        from: paymentStatus,
        to: paymentStatus,
        extra?: Partial<PaymentRequestProps>,
    ): Promise<PaymentRequest | null> {
        const update: Record<string, any> = { ...extra, status: to };
        if (update.transaction) update.transaction = stringToObjectId(update.transaction as string);

        // The status guard in the query makes the transition atomic — a
        // concurrent transition on the same request loses and gets null.
        const updated = await this.getModel().findOneAndUpdate(
            { _id: stringToObjectId(id), status: from, deleted: false },
            { $set: update },
            { new: true },
        );
        return updated ? new PaymentRequest(updated.toObject({ virtuals: true }) as any) : null;
    }
}
