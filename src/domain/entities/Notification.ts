export enum notificationType {
    message = "message",
    payment_request = "payment_request",
    payment_received = "payment_received",
    payment_accepted = "payment_accepted",
    payment_rejected = "payment_rejected",
}

export interface NotificationProps {
    id: string;
    created_at: Date;
    updated_at?: Date;
    /** Recipient. */
    user: string;
    type: notificationType;
    title: string;
    body: string;
    /** Deep-link payload (chat_id, message_id, payment_request_id, ...). */
    data?: Record<string, any>;
    read: boolean;
    read_at?: Date | null;
}

export class Notification {
    public readonly id: string;
    public readonly created_at: Date;
    public readonly updated_at?: Date;
    public readonly user: string;
    public readonly type: notificationType;
    public readonly title: string;
    public readonly body: string;
    public readonly data?: Record<string, any>;
    public readonly read: boolean;
    public readonly read_at?: Date | null;

    constructor(props: NotificationProps) {
        this.id = props.id;
        this.created_at = props.created_at;
        this.updated_at = props.updated_at;
        this.user = String(props.user);
        this.type = props.type;
        this.title = props.title;
        this.body = props.body;
        this.data = props.data ?? {};
        this.read = props.read ?? false;
        this.read_at = props.read_at ?? null;
    }
}
