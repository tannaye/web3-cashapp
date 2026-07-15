import { Document, Schema, Model, model, Types } from "mongoose";
import { messageType } from "@domain/entities/Message";

export interface MessageDocument extends Document {
    id: string;
    created_at: Date;
    updated_at?: Date;
    chat: Types.ObjectId;
    sender: Types.ObjectId;
    type: messageType;
    text?: string;
    reply_to?: Types.ObjectId | null;
    reactions: { user: Types.ObjectId; emoji: string }[];
    read_at?: Date | null;
    edited_at?: Date | null;
    deleted_for_everyone: boolean;
    deleted_for: Types.ObjectId[];
    pinned: boolean;
    pinned_at?: Date | null;
    payment_request?: Types.ObjectId | null;
    transaction?: Types.ObjectId | null;
    deleted: boolean;
}

const MessageSchema: Schema<MessageDocument> = new Schema<MessageDocument>(
    {
        chat: { type: Schema.Types.ObjectId, ref: "Chat", required: true },
        sender: { type: Schema.Types.ObjectId, ref: "User", required: true },
        type: {
            type: String,
            enum: Object.values(messageType),
            default: messageType.text,
        },
        text: { type: String, maxlength: 2000 },
        reply_to: { type: Schema.Types.ObjectId, ref: "Message", default: null },
        reactions: {
            type: [
                {
                    _id: false,
                    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
                    emoji: { type: String, required: true },
                },
            ],
            default: [],
        },
        read_at: { type: Date, default: null },
        edited_at: { type: Date, default: null },
        deleted_for_everyone: { type: Boolean, default: false },
        // Users who removed the message from their own view ("delete for me").
        deleted_for: { type: [{ type: Schema.Types.ObjectId, ref: "User" }], default: [], select: false },
        pinned: { type: Boolean, default: false },
        pinned_at: { type: Date, default: null },
        payment_request: { type: Schema.Types.ObjectId, ref: "PaymentRequest", default: null },
        transaction: { type: Schema.Types.ObjectId, ref: "Transaction", default: null },
        deleted: { type: Boolean, default: false, select: false },
    },
    {
        id: true,
        timestamps: { createdAt: "created_at", updatedAt: "updated_at" },
        minimize: false,
    },
);

MessageSchema.index({ chat: 1, created_at: -1 });
MessageSchema.index({ chat: 1, pinned: 1, created_at: -1 });

const MessageModel: Model<MessageDocument> = model<MessageDocument>("Message", MessageSchema);
export default MessageModel;
