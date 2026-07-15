export enum messageType {
    text = "text",
    payment = "payment",
    system = "system",
}

export interface MessageReaction {
    user: string;
    emoji: string;
}

/** Snapshot of the quoted message, joined in on list queries for replies. */
export interface ReplyToSnapshot {
    id: string;
    sender: string;
    type: string;
    text?: string;
    created_at: Date;
    deleted_for_everyone?: boolean;
}

export interface MessageProps {
    id: string;
    created_at: Date;
    updated_at?: Date;
    chat: string;
    sender: string;
    type: messageType;
    text?: string;
    reply_to?: string | null;
    reply_to_message?: ReplyToSnapshot | null;
    reactions: MessageReaction[];
    read_at?: Date | null;
    edited_at?: Date | null;
    deleted_for_everyone: boolean;
    pinned: boolean;
    pinned_at?: Date | null;
    /** Set on payment-type messages: the request card rendered in the chat. */
    payment_request?: string | null;
    payment_request_data?: Record<string, any> | null;
    /** Set on payment-type messages for direct sends: the verified transfer. */
    transaction?: string | null;
    transaction_data?: Record<string, any> | null;
}

export class Message {
    public readonly id: string;
    public readonly created_at: Date;
    public readonly updated_at?: Date;
    public readonly chat: string;
    public readonly sender: string;
    public readonly type: messageType;
    public readonly text?: string;
    public readonly reply_to?: string | null;
    public readonly reply_to_message?: ReplyToSnapshot | null;
    public readonly reactions: MessageReaction[];
    public readonly read_at?: Date | null;
    public readonly edited_at?: Date | null;
    public readonly deleted_for_everyone: boolean;
    public readonly pinned: boolean;
    public readonly pinned_at?: Date | null;
    public readonly payment_request?: string | null;
    public readonly payment_request_data?: Record<string, any> | null;
    public readonly transaction?: string | null;
    public readonly transaction_data?: Record<string, any> | null;

    constructor(props: MessageProps) {
        this.id = props.id;
        this.created_at = props.created_at;
        this.updated_at = props.updated_at;
        this.chat = String(props.chat);
        this.sender = String(props.sender);
        this.type = props.type;
        this.deleted_for_everyone = props.deleted_for_everyone ?? false;
        // Tombstones never expose their original content.
        this.text = this.deleted_for_everyone ? undefined : props.text;
        this.reply_to = props.reply_to ? String(props.reply_to) : null;
        this.reply_to_message = props.reply_to_message ?? null;
        this.reactions = (props.reactions ?? []).map(r => ({ user: String(r.user), emoji: r.emoji }));
        this.read_at = props.read_at ?? null;
        this.edited_at = props.edited_at ?? null;
        this.pinned = props.pinned ?? false;
        this.pinned_at = props.pinned_at ?? null;
        this.payment_request = props.payment_request ? String(props.payment_request) : null;
        this.payment_request_data = props.payment_request_data ?? null;
        this.transaction = props.transaction ? String(props.transaction) : null;
        this.transaction_data = props.transaction_data ?? null;
    }
}
