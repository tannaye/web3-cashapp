import { Document, Schema, Model, model, Types } from "mongoose";

export interface ChatDocument extends Document {
    id: string;
    created_at: Date;
    updated_at?: Date;
    participants: Types.ObjectId[];
    pair_key: string;
    last_message?: Record<string, any> | null;
    last_message_at?: Date;
    unread_counts: Map<string, number>;
    deleted: boolean;
}

const ChatSchema: Schema<ChatDocument> = new Schema<ChatDocument>(
    {
        participants: {
            type: [{ type: Schema.Types.ObjectId, ref: "User" }],
            required: true,
            validate: [(v: unknown[]) => v.length === 2, "A chat has exactly two participants"],
        },
        // Sorted "<idA>:<idB>" — a unique key for the pair (multikey indexes can't enforce pair uniqueness).
        pair_key: { type: String, required: true, unique: true },
        last_message: { type: Schema.Types.Mixed, default: null },
        last_message_at: { type: Date },
        unread_counts: { type: Map, of: Number, default: {} },
        deleted: { type: Boolean, default: false, select: false },
    },
    {
        id: true,
        timestamps: { createdAt: "created_at", updatedAt: "updated_at" },
        minimize: false,
    },
);

ChatSchema.index({ participants: 1, last_message_at: -1 });

const ChatModel: Model<ChatDocument> = model<ChatDocument>("Chat", ChatSchema);
export default ChatModel;
