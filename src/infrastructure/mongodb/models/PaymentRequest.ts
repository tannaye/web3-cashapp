import { Document, Schema, Model, model, Types } from "mongoose";
import { paymentStatus } from "@domain/entities/PaymentRequest";
import { tokenSymbol } from "@domain/entities/Transaction";

export interface PaymentRequestDocument extends Document {
    id: string;
    created_at: Date;
    updated_at?: Date;
    chat: Types.ObjectId;
    message?: Types.ObjectId | null;
    requester: Types.ObjectId;
    payer: Types.ObjectId;
    amount: number;
    token: tokenSymbol;
    note?: string;
    status: paymentStatus;
    expires_at: Date;
    transaction?: Types.ObjectId | null;
    paid_at?: Date | null;
    rejected_at?: Date | null;
    cancelled_at?: Date | null;
    deleted: boolean;
}

const PaymentRequestSchema: Schema<PaymentRequestDocument> = new Schema<PaymentRequestDocument>(
    {
        chat: { type: Schema.Types.ObjectId, ref: "Chat", required: true },
        message: { type: Schema.Types.ObjectId, ref: "Message", default: null },
        requester: { type: Schema.Types.ObjectId, ref: "User", required: true },
        payer: { type: Schema.Types.ObjectId, ref: "User", required: true },
        amount: { type: Number, required: true, min: 0 },
        token: { type: String, enum: Object.values(tokenSymbol), required: true },
        note: { type: String, maxlength: 200 },
        status: {
            type: String,
            enum: Object.values(paymentStatus),
            default: paymentStatus.pending,
        },
        expires_at: { type: Date, required: true },
        transaction: { type: Schema.Types.ObjectId, ref: "Transaction", default: null },
        paid_at: { type: Date, default: null },
        rejected_at: { type: Date, default: null },
        cancelled_at: { type: Date, default: null },
        deleted: { type: Boolean, default: false, select: false },
    },
    {
        id: true,
        timestamps: { createdAt: "created_at", updatedAt: "updated_at" },
        minimize: false,
    },
);

PaymentRequestSchema.index({ chat: 1, created_at: -1 });
PaymentRequestSchema.index({ payer: 1, status: 1 });
PaymentRequestSchema.index({ status: 1, expires_at: 1 });

const PaymentRequestModel: Model<PaymentRequestDocument> = model<PaymentRequestDocument>(
    "PaymentRequest",
    PaymentRequestSchema,
);
export default PaymentRequestModel;
