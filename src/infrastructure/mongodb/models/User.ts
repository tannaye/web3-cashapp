import { Document, Schema, Model, model } from "mongoose";
import { UserProps, userRole, userStatus } from "@domain/entities/User";

export interface UserDocument extends Document, Omit<UserProps, "id"> {
    id: string;
    created_at: Date;
    updated_at?: Date;
    deleted: boolean;
}

const UserSchema: Schema<UserDocument> = new Schema<UserDocument>(
    {
        username: { type: String, lowercase: true, required: true, unique: true },
        display_name: { type: String, required: true },
        wallet_address: { type: String, required: true, unique: true },
        avatar: { type: String },
        bio: { type: String },
        device_tokens: { type: [String], default: [] },
        last_seen: { type: Date },
        is_online: { type: Boolean, default: false },
        status: {
            type: String,
            enum: Object.values(userStatus),
            default: userStatus.active,
        },
        role: {
            type: String,
            enum: Object.values(userRole),
            default: userRole.user,
        },
        deleted: { type: Boolean, default: false, select: false },
    },
    {
        id: true,
        timestamps: { createdAt: "created_at", updatedAt: "updated_at" },
        minimize: false,
    },
);

UserSchema.index(
    { username: "text", display_name: "text" },
    { name: "default", default_language: "en", language_override: "en" },
);

const UserModel: Model<UserDocument> = model<UserDocument>("User", UserSchema);
export default UserModel;
