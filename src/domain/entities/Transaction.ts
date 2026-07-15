export enum tokenSymbol {
    SOL = "SOL",
    USDC = "USDC",
    USDT = "USDT",
}

export enum transactionStatus {
    confirmed = "confirmed",
    failed = "failed",
}

export type transactionDirection = "sent" | "received";

/** Public snapshot of the other party's profile, joined in on list queries. */
export interface CounterpartySummary {
    id: string;
    username: string;
    display_name: string;
    wallet_address: string;
    avatar?: string;
}

export interface TransactionProps {
    id: string;
    created_at: Date;
    updated_at?: Date;
    signature: string;
    sender: string;
    receiver: string;
    sender_address: string;
    receiver_address: string;
    token: tokenSymbol;
    amount: number;
    status: transactionStatus;
    explorer_url: string;
    chat?: string | null;
    payment_request?: string | null;
    /** On-chain block time. */
    block_time?: Date | null;
    /** Resolved for a specific viewer on list queries. */
    direction?: transactionDirection;
    counterparty_user?: CounterpartySummary;
}

export class Transaction {
    public readonly id: string;
    public readonly created_at: Date;
    public readonly updated_at?: Date;
    public readonly signature: string;
    public readonly sender: string;
    public readonly receiver: string;
    public readonly sender_address: string;
    public readonly receiver_address: string;
    public readonly token: tokenSymbol;
    public readonly amount: number;
    public readonly status: transactionStatus;
    public readonly explorer_url: string;
    public readonly chat?: string | null;
    public readonly payment_request?: string | null;
    public readonly block_time?: Date | null;
    public readonly direction?: transactionDirection;
    public readonly counterparty_user?: CounterpartySummary;

    constructor(props: TransactionProps) {
        this.id = props.id;
        this.created_at = props.created_at;
        this.updated_at = props.updated_at;
        this.signature = props.signature;
        this.sender = String(props.sender);
        this.receiver = String(props.receiver);
        this.sender_address = props.sender_address;
        this.receiver_address = props.receiver_address;
        this.token = props.token;
        this.amount = props.amount;
        this.status = props.status;
        this.explorer_url = props.explorer_url;
        this.chat = props.chat ? String(props.chat) : null;
        this.payment_request = props.payment_request ? String(props.payment_request) : null;
        this.block_time = props.block_time ?? null;
        this.direction = props.direction;
        this.counterparty_user = props.counterparty_user;
    }
}
