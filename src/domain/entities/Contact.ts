/** Public snapshot of the contact's user profile, joined in on list queries. */
export interface ContactUserSummary {
    id: string;
    username: string;
    display_name: string;
    wallet_address: string;
    avatar?: string;
    bio?: string;
    is_online?: boolean;
    last_seen?: Date;
}

export interface ContactProps {
    id: string;
    created_at: Date;
    updated_at?: Date;
    owner: string;
    contact: string;
    is_favorite: boolean;
    is_blocked: boolean;
    last_interaction_at?: Date;
    contact_user?: ContactUserSummary;
}

export class Contact {
    public readonly id: string;
    public readonly created_at: Date;
    public readonly updated_at?: Date;
    public readonly owner: string;
    public readonly contact: string;
    public readonly is_favorite: boolean;
    public readonly is_blocked: boolean;
    public readonly last_interaction_at?: Date;
    public readonly contact_user?: ContactUserSummary;

    constructor(props: ContactProps) {
        this.id = props.id;
        this.created_at = props.created_at;
        this.updated_at = props.updated_at;
        this.owner = String(props.owner);
        this.contact = String(props.contact);
        this.is_favorite = props.is_favorite ?? false;
        this.is_blocked = props.is_blocked ?? false;
        this.last_interaction_at = props.last_interaction_at;
        this.contact_user = props.contact_user;
    }
}
