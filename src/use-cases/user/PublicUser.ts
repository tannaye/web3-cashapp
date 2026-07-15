import { User } from "@domain/entities/User";

/**
 * The user shape safe to show to OTHER users — everything except private
 * operational fields (`device_tokens`, `role`, `status`).
 */
export interface PublicUser {
    id: string;
    username: string;
    display_name: string;
    wallet_address: string;
    avatar?: string;
    bio?: string;
    is_online: boolean;
    last_seen?: Date;
    created_at: Date;
}

export const toPublicUser = (user: User): PublicUser => ({
    id: user.id,
    username: user.username,
    display_name: user.display_name,
    wallet_address: user.wallet_address,
    avatar: user.avatar,
    bio: user.bio,
    is_online: user.is_online,
    last_seen: user.last_seen,
    created_at: user.created_at,
});
