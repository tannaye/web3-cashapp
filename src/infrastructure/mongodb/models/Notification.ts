import { Document, Schema, Model, model, Types } from "mongoose";
import { notificationType } from "@domain/entities/Notification";

export interface NotificationDocument extends Document {
    id: string;
    created_at: Date;
    updated_at?: Date;
    user: Types.ObjectId;
    type: notificationType;
    title: string;
    body: string;
    data?: Record<string, any>;
    read: boolean;
    read_at?: Date | null;
    deleted: boolean;
}

const NotificationSchema: Schema<NotificationDocument> = new Schema<NotificationDocument>(
    {
        user: { type: Schema.Types.ObjectId, ref: "User", required: true },
        type: { type: String, enum: Object.values(notificationType), required: true },
        title: { type: String, required: true },
        body: { type: String, required: true },
        data: { type: Schema.Types.Mixed, default: {} },
        read: { type: Boolean, default: false },
        read_at: { type: Date, default: null },
        deleted: { type: Boolean, default: false, select: false },
    },
    {
        id: true,
        timestamps: { createdAt: "created_at", updatedAt: "updated_at" },
        minimize: false,
    },
);

NotificationSchema.index({ user: 1, created_at: -1 });
NotificationSchema.index({ user: 1, read: 1 });

const NotificationModel: Model<NotificationDocument> = model<NotificationDocument>("Notification", NotificationSchema);
export default NotificationModel;
