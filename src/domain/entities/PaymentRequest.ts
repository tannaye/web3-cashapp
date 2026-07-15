import { tokenSymbol } from "@domain/entities/Transaction";

export enum paymentStatus {
    pending = "pending",
    accepted = "accepted",
    rejected = "rejected",
    cancelled = "cancelled",
    expired = "expired",
    paid = "paid",
}

export interface PaymentRequestProps {
    id: string;
    created_at: Date;
    updated_at?: Date;
    chat: string;
    /** The payment message rendered in the chat timeline. */
    message?: string | null;
    /** Who asked for the money. */
    requester: string;
    /** Who is expected to pay. */
    payer: string;
    amount: number;
    token: tokenSymbol;
    note?: string;
    status: paymentStatus;
    expires_at: Date;
    transaction?: string | null;
    paid_at?: Date | null;
    rejected_at?: Date | null;
    cancelled_at?: Date | null;
}

export class PaymentRequest {
    public readonly id: string;
    public readonly created_at: Date;
    public readonly updated_at?: Date;
    public readonly chat: string;
    public readonly message?: string | null;
    public readonly requester: string;
    public readonly payer: string;
    public readonly amount: number;
    public readonly token: tokenSymbol;
    public readonly note?: string;
    public readonly status: paymentStatus;
    public readonly expires_at: Date;
    public readonly transaction?: string | null;
    public readonly paid_at?: Date | null;
    public readonly rejected_at?: Date | null;
    public readonly cancelled_at?: Date | null;

    constructor(props: PaymentRequestProps) {
        this.id = props.id;
        this.created_at = props.created_at;
        this.updated_at = props.updated_at;
        this.chat = String(props.chat);
        this.message = props.message ? String(props.message) : null;
        this.requester = String(props.requester);
        this.payer = String(props.payer);
        this.amount = props.amount;
        this.token = props.token;
        this.note = props.note;
        this.status = props.status;
        this.expires_at = props.expires_at;
        this.transaction = props.transaction ? String(props.transaction) : null;
        this.paid_at = props.paid_at ?? null;
        this.rejected_at = props.rejected_at ?? null;
        this.cancelled_at = props.cancelled_at ?? null;
    }
}
