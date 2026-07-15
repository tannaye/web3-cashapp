import { Logger } from "@domain/types/Common";
import { TokenCacheInterface } from "@domain/interfaces/cache/TokenCacheInterface";
import { SignatureVerifier } from "@domain/interfaces/cryptography/SignatureVerifier";
import BadRequestError from "@domain/errors/BadRequestError";
import { appName, challengeTtlMinutes } from "@infra/config/env";
import { uid } from "rand-token";

export interface RequestChallengeRequest {
    wallet_address: string;
}

export interface RequestChallengeResponse {
    wallet_address: string;
    nonce: string;
    message: string;
    expires_in_minutes: number;
}

/**
 * Builds the human-readable message a wallet signs to prove ownership of `walletAddress`.
 * The same builder is used on verification so the signed bytes match exactly.
 */
export const buildChallengeMessage = (walletAddress: string, nonce: string): string =>
    `${appName} wants you to sign in with your Solana account:\n` +
    `${walletAddress}\n\n` +
    `Sign this message to authenticate. This request will not trigger a blockchain transaction ` +
    `or cost any gas fees.\n\n` +
    `Nonce: ${nonce}`;

export class RequestChallenge {
    constructor(
        private readonly logger: Logger,
        private readonly tokenCache: TokenCacheInterface,
        private readonly signatureVerifier: SignatureVerifier,
    ) {}

    async execute(data: RequestChallengeRequest): Promise<RequestChallengeResponse> {
        this.logger.debug("Request Challenge Use Case");

        if (!this.signatureVerifier.isValidAddress(data.wallet_address)) {
            throw new BadRequestError("Invalid Solana wallet address");
        }

        const nonce = uid(32);
        const message = buildChallengeMessage(data.wallet_address, nonce);

        // Keyed by wallet address so a new challenge overwrites any previous one.
        await this.tokenCache.create({
            token: data.wallet_address,
            type: "challenge",
            data: { nonce, message },
            exp: challengeTtlMinutes,
        });

        return {
            wallet_address: data.wallet_address,
            nonce,
            message,
            expires_in_minutes: challengeTtlMinutes,
        };
    }
}
