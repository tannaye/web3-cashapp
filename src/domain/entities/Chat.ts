import { ContactUserSummary } from "@domain/entities/Contact";

/**
 * Denormalized snapshot of the latest message, kept on the chat so list
 * screens don't need a per-chat query into the messages collection.
 */
export interface LastMessageSnapshot {
    id: string;
    sender: string;
    type: string;
    text?: string;
    created_at: Date;
    deleted?: boolean;
}

export interface ChatProps {
    id: string;
    created_at: Date;
    updated_at?: Date;
    /** Exactly two user ids, stored sorted so a pair always maps to one chat. */
    participants: string[];
    last_message?: LastMessageSnapshot | null;
    last_message_at?: Date;
    /** Per-participant unread counters, keyed by user id. */
    unread_counts?: Record<string, number> | Map<string, number>;
    /** The other participant's id, resolved for a specific viewer. */
    other?: string;
    other_user?: ContactUserSummary;
    /** Unread counter resolved for a specific viewer. */
    unread_count?: number;
}

export class Chat {
    public readonly id: string;
    public readonly created_at: Date;
    public readonly updated_at?: Date;
    public readonly participants: string[];
    public readonly last_message?: LastMessageSnapshot | null;
    public readonly last_message_at?: Date;
    public readonly unread_counts: Record<string, number>;
    public readonly other?: string;
    public readonly other_user?: ContactUserSummary;
    public readonly unread_count?: number;

    constructor(props: ChatProps) {
        this.id = props.id;
        this.created_at = props.created_at;
        this.updated_at = props.updated_at;
        this.participants = (props.participants ?? []).map(String);
        this.last_message = props.last_message;
        this.last_message_at = props.last_message_at;
        this.unread_counts =
            props.unread_counts instanceof Map ? Object.fromEntries(props.unread_counts) : (props.unread_counts ?? {});
        this.other = props.other ? String(props.other) : undefined;
        this.other_user = props.other_user;
        this.unread_count = props.unread_count;
    }
}
