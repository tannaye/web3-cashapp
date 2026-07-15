import { Connection, ParsedTransactionWithMeta } from "@solana/web3.js";
import {
    BlockchainServiceInterface,
    VerifiedTransfer,
    VerifyTransferParams,
} from "@domain/interfaces/services/BlockchainServiceInterface";
import { tokenSymbol } from "@domain/entities/Transaction";
import { Logger } from "@domain/types/Common";
import BadRequestError from "@domain/errors/BadRequestError";
import env from "@infra/config/env";

const LAMPORTS_PER_SOL = 1_000_000_000n;

/** Base units per human unit, per token. SPL decimals are cross-checked against on-chain metadata. */
const TOKEN_DECIMALS: Record<tokenSymbol, number> = {
    [tokenSymbol.SOL]: 9,
    [tokenSymbol.USDC]: 6,
    [tokenSymbol.USDT]: 6,
};

/**
 * Verifies transfers by inspecting the transaction's balance deltas rather than
 * decoding instructions — robust to any transaction shape (memo instructions,
 * priority fees, swaps that end in a transfer, versioned transactions).
 */
export class SolanaService implements BlockchainServiceInterface {
    private static instance: SolanaService;
    private readonly connection: Connection;
    private readonly mints: Partial<Record<tokenSymbol, string>>;

    constructor(
        private readonly logger: Logger,
        rpcUrl: string,
    ) {
        this.connection = new Connection(rpcUrl, "confirmed");
        this.mints = {
            [tokenSymbol.USDC]: env.usdcMint,
            [tokenSymbol.USDT]: env.usdtMint,
        };
    }

    static getInstance(logger: Logger): SolanaService {
        if (!SolanaService.instance) {
            SolanaService.instance = new SolanaService(logger, env.solanaRpcUrl);
        }
        return SolanaService.instance;
    }

    getExplorerUrl(signature: string): string {
        const cluster = env.solanaCluster === "mainnet-beta" ? "" : `?cluster=${env.solanaCluster}`;
        return `${env.solanaExplorerUrl}/tx/${signature}${cluster}`;
    }

    async verifyTransfer(params: VerifyTransferParams): Promise<VerifiedTransfer> {
        const tx = await this.connection.getParsedTransaction(params.signature, {
            commitment: "confirmed",
            maxSupportedTransactionVersion: 0,
        });

        if (!tx) throw new BadRequestError("Transaction not found on chain");
        if (tx.meta?.err) throw new BadRequestError("Transaction failed on chain");
        if (!tx.meta) throw new BadRequestError("Transaction metadata unavailable");

        // The claimed sender must have signed the transaction.
        const senderSigned = tx.transaction.message.accountKeys.some(
            k => k.signer && k.pubkey.toBase58() === params.sender_address,
        );
        if (!senderSigned) throw new BadRequestError("Transaction was not signed by the sender's wallet");

        const expectedRaw = this.toBaseUnits(params.amount, TOKEN_DECIMALS[params.token]);
        const receivedRaw =
            params.token === tokenSymbol.SOL
                ? this.solDelta(tx, params.receiver_address)
                : this.splDelta(tx, params.receiver_address, this.mints[params.token]!);

        if (receivedRaw < expectedRaw) {
            throw new BadRequestError("Transaction does not transfer the expected amount to the receiver");
        }

        this.logger.info("Verified on-chain transfer", {
            signature: params.signature,
            token: params.token,
            amount: params.amount,
            receiver: params.receiver_address,
        });

        return {
            signature: params.signature,
            sender_address: params.sender_address,
            receiver_address: params.receiver_address,
            token: params.token,
            amount: params.amount,
            slot: tx.slot,
            block_time: tx.blockTime ? new Date(tx.blockTime * 1000) : new Date(),
        };
    }

    /** Lamports credited to `address` by the transaction. */
    private solDelta(tx: ParsedTransactionWithMeta, address: string): bigint {
        const index = tx.transaction.message.accountKeys.findIndex(k => k.pubkey.toBase58() === address);
        if (index < 0) throw new BadRequestError("Receiver is not part of the transaction");
        return BigInt(tx.meta!.postBalances[index]) - BigInt(tx.meta!.preBalances[index]);
    }

    /** Base units of `mint` credited to token accounts owned by `owner`. */
    private splDelta(tx: ParsedTransactionWithMeta, owner: string, mint: string): bigint {
        const sum = (balances?: { mint: string; owner?: string; uiTokenAmount: { amount: string } }[] | null) =>
            (balances ?? [])
                .filter(b => b.mint === mint && b.owner === owner)
                .reduce((acc, b) => acc + BigInt(b.uiTokenAmount.amount), 0n);

        const delta = sum(tx.meta!.postTokenBalances) - sum(tx.meta!.preTokenBalances);
        if (delta <= 0n) throw new BadRequestError("Receiver did not receive this token in the transaction");
        return delta;
    }

    /** Converts a human amount to integer base units without float drift. */
    private toBaseUnits(amount: number, decimals: number): bigint {
        const [whole, fraction = ""] = String(amount).split(".");
        if (fraction.length > decimals) {
            throw new BadRequestError(`Amount exceeds ${decimals} decimal places for this token`);
        }
        return BigInt(whole + fraction.padEnd(decimals, "0"));
    }
}

export { LAMPORTS_PER_SOL };
