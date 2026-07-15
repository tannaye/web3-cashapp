import nacl from "tweetnacl";
import bs58 from "bs58";
import { PublicKey } from "@solana/web3.js";
import { SignatureVerifier, VerifySignatureParams } from "@domain/interfaces/cryptography/SignatureVerifier";

/**
 * Verifies ed25519 message signatures produced by Solana wallets.
 *
 * - `address` is a base58-encoded Solana public key.
 * - `signature` is the base58-encoded detached signature returned by the
 *   wallet's `signMessage`.
 * - `message` is the exact UTF-8 string the wallet signed.
 */
export class SolanaSignatureVerifier implements SignatureVerifier {
    private static instance: SolanaSignatureVerifier;

    static getInstance(): SolanaSignatureVerifier {
        if (!SolanaSignatureVerifier.instance) {
            SolanaSignatureVerifier.instance = new SolanaSignatureVerifier();
        }
        return SolanaSignatureVerifier.instance;
    }

    isValidAddress(address: string): boolean {
        try {
            // PublicKey throws for malformed keys and enforces the on-curve check.
            return PublicKey.isOnCurve(new PublicKey(address).toBytes());
        } catch {
            return false;
        }
    }

    verify({ message, signature, address }: VerifySignatureParams): boolean {
        try {
            const publicKeyBytes = new PublicKey(address).toBytes();
            const messageBytes = new TextEncoder().encode(message);
            const signatureBytes = bs58.decode(signature);
            return nacl.sign.detached.verify(messageBytes, signatureBytes, publicKeyBytes);
        } catch {
            return false;
        }
    }
}
