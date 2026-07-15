export interface VerifySignatureParams {
    message: string;
    signature: string;
    address: string;
}

/**
 * Port for verifying an off-chain message signature against a wallet address.
 * The backend is non-custodial: it never holds private keys — it only proves
 * that the caller controls the private key behind `address` by checking that
 * `signature` over `message` is valid.
 */
export interface SignatureVerifier {
    /** Returns `true` when `signature` is a valid signature of `message` by `address`. */
    verify(params: VerifySignatureParams): boolean;

    /** Returns `true` when `address` is a well-formed public key for the chain. */
    isValidAddress(address: string): boolean;
}
