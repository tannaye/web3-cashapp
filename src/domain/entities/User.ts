export enum userStatus {
    active = "active",
    deactivated = "deactivated",
    suspended = "suspended",
}

export enum userRole {
    user = "user",
    admin = "admin",
}

export interface UserProps {
    id: string;
    created_at: Date;
    updated_at?: Date;
    username: string;
    display_name: string;
    wallet_address: string;
    avatar?: string;
    bio?: string;
    device_tokens: string[];
    last_seen?: Date;
    is_online: boolean;
    status: userStatus;
    role: userRole;
}

export class User {
    public readonly id: string;
    public readonly created_at: Date;
    public readonly updated_at?: Date;
    public readonly username: string;
    public readonly display_name: string;
    public readonly wallet_address: string;
    public readonly avatar?: string;
    public readonly bio?: string;
    public readonly device_tokens: string[];
    public readonly last_seen?: Date;
    public readonly is_online: boolean;
    public readonly status: userStatus;
    public readonly role: userRole;

    constructor(props: UserProps) {
        this.id = props.id;
        this.created_at = props.created_at;
        this.updated_at = props.updated_at;
        this.username = props.username;
        this.display_name = props.display_name;
        this.wallet_address = props.wallet_address;
        this.avatar = props.avatar;
        this.bio = props.bio;
        this.device_tokens = props.device_tokens ?? [];
        this.last_seen = props.last_seen;
        this.is_online = props.is_online;
        this.status = props.status;
        this.role = props.role;
    }
}
