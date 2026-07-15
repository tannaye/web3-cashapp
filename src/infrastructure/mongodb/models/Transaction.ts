import { Document, Schema, Model, model, Types } from "mongoose";
import { tokenSymbol, transactionStatus } from "@domain/entities/Transaction";

export interface TransactionDocument extends Document {
    id: string;
    created_at: Date;
    updated_at?: Date;
    signature: string;
    sender: Types.ObjectId;
    receiver: Types.ObjectId;
    sender_address: string;
    receiver_address: string;
    token: tokenSymbol;
    amount: number;
    status: transactionStatus;
    explorer_url: string;
    chat?: Types.ObjectId | null;
    payment_request?: Types.ObjectId | null;
    block_time?: Date | null;
    deleted: boolean;
}

const TransactionSchema: Schema<TransactionDocument> = new Schema<TransactionDocument>(
    {
        // Unique: an on-chain transaction can back at most one recorded payment (replay protection).
        signature: { type: String, required: true, unique: true },
        sender: { type: Schema.Types.ObjectId, ref: "User", required: true },
        receiver: { type: Schema.Types.ObjectId, ref: "User", required: true },
        sender_address: { type: String, required: true },
        receiver_address: { type: String, required: true },
        token: { type: String, enum: Object.values(tokenSymbol), required: true },
        amount: { type: Number, required: true, min: 0 },
        status: {
            type: String,
            enum: Object.values(transactionStatus),
            default: transactionStatus.confirmed,
        },
        explorer_url: { type: String, required: true },
        chat: { type: Schema.Types.ObjectId, ref: "Chat", default: null },
        payment_request: { type: Schema.Types.ObjectId, ref: "PaymentRequest", default: null },
        block_time: { type: Date, default: null },
        deleted: { type: Boolean, default: false, select: false },
    },
    {
        id: true,
        timestamps: { createdAt: "created_at", updatedAt: "updated_at" },
        minimize: false,
    },
);

TransactionSchema.index({ sender: 1, created_at: -1 });
TransactionSchema.index({ receiver: 1, created_at: -1 });

const TransactionModel: Model<TransactionDocument> = model<TransactionDocument>("Transaction", TransactionSchema);
export default TransactionModel;
