import { Keypair } from "@solana/web3.js";
import nacl from "tweetnacl";
import bs58 from "bs58";
import { SolanaSignatureVerifier } from "@infra/cryptography/SolanaSignatureVerifier";

describe("SolanaSignatureVerifier", () => {
    const verifier = SolanaSignatureVerifier.getInstance();
    const keypair = Keypair.generate();
    const address = keypair.publicKey.toBase58();
    const message = "Solana Cash App wants you to sign in:\nNonce: abc123";
    const signature = bs58.encode(nacl.sign.detached(new TextEncoder().encode(message), keypair.secretKey));

    it("accepts a valid on-curve address", () => {
        expect(verifier.isValidAddress(address)).toBe(true);
    });

    it("rejects malformed addresses", () => {
        expect(verifier.isValidAddress("not-a-key")).toBe(false);
        expect(verifier.isValidAddress("")).toBe(false);
    });

    it("verifies a genuine signature", () => {
        expect(verifier.verify({ message, signature, address })).toBe(true);
    });

    it("rejects a tampered message", () => {
        expect(verifier.verify({ message: message + "!", signature, address })).toBe(false);
    });

    it("rejects a signature from a different wallet", () => {
        const other = Keypair.generate().publicKey.toBase58();
        expect(verifier.verify({ message, signature, address: other })).toBe(false);
    });

    it("rejects garbage signatures without throwing", () => {
        expect(verifier.verify({ message, signature: "!!!not-base58!!!", address })).toBe(false);
    });
});
