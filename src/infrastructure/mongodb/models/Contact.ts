import { Document, Schema, Model, model, Types } from "mongoose";

export interface ContactDocument extends Document {
    id: string;
    created_at: Date;
    updated_at?: Date;
    owner: Types.ObjectId;
    contact: Types.ObjectId;
    is_favorite: boolean;
    is_blocked: boolean;
    last_interaction_at?: Date;
    deleted: boolean;
}

const ContactSchema: Schema<ContactDocument> = new Schema<ContactDocument>(
    {
        owner: { type: Schema.Types.ObjectId, ref: "User", required: true },
        contact: { type: Schema.Types.ObjectId, ref: "User", required: true },
        is_favorite: { type: Boolean, default: false },
        is_blocked: { type: Boolean, default: false },
        last_interaction_at: { type: Date },
        deleted: { type: Boolean, default: false, select: false },
    },
    {
        id: true,
        timestamps: { createdAt: "created_at", updatedAt: "updated_at" },
        minimize: false,
    },
);

// One contact row per (owner, contact) pair — removals are soft-deletes and re-adds restore the row.
ContactSchema.index({ owner: 1, contact: 1 }, { unique: true });
ContactSchema.index({ owner: 1, last_interaction_at: -1 });

const ContactModel: Model<ContactDocument> = model<ContactDocument>("Contact", ContactSchema);
export default ContactModel;
