import { tokenSymbol } from "@domain/entities/Transaction";

export interface VerifyTransferParams {
    /** Base58 transaction signature the client submitted on-chain. */
    signature: string;
    sender_address: string;
    receiver_address: string;
    token: tokenSymbol;
    /** Human amount (e.g. 25.5 USDC); the adapter converts to base units. */
    amount: number;
}

export interface VerifiedTransfer {
    signature: string;
    sender_address: string;
    receiver_address: string;
    token: tokenSymbol;
    amount: number;
    slot: number;
    block_time: Date;
}

/**
 * Port for verifying client-submitted transactions against the chain.
 * The backend is non-custodial: it never builds, signs, or submits
 * transactions — it only confirms that a claimed transfer really happened.
 */
export interface BlockchainServiceInterface {
    /**
     * Confirms that `signature` is a finalized, successful transaction signed by
     * `sender_address` that credited `receiver_address` with at least `amount`
     * of `token`. Throws `BadRequestError` when any check fails.
     */
    verifyTransfer(params: VerifyTransferParams): Promise<VerifiedTransfer>;

    /** Explorer URL for a transaction signature (cluster-aware). */
    getExplorerUrl(signature: string): string;
}
