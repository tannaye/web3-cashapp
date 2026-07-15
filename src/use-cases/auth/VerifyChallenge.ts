import { Logger } from "@domain/types/Common";
import { UserRepositoryInterface } from "@domain/interfaces/repositories/UserRepositoryInterface";
import { TokenCacheInterface } from "@domain/interfaces/cache/TokenCacheInterface";
import { SignatureVerifier } from "@domain/interfaces/cryptography/SignatureVerifier";
import { CreateSession, SessionTokens } from "@use-cases/auth/CreateSession";
import { User, userRole, userStatus } from "@domain/entities/User";
import UnAuthorizedError from "@domain/errors/UnAuthorizedError";
import BadRequestError from "@domain/errors/BadRequestError";

export interface VerifyChallengeRequest {
    wallet_address: string;
    signature: string;
    nonce: string;
}

export interface VerifyChallengeResponse extends SessionTokens {
    user: User;
}

const shortenAddress = (address: string): string => `${address.slice(0, 4)}…${address.slice(-4)}`;

export class VerifyChallenge {
    constructor(
        private readonly logger: Logger,
        private readonly userRepo: UserRepositoryInterface,
        private readonly tokenCache: TokenCacheInterface,
        private readonly signatureVerifier: SignatureVerifier,
        private readonly createSession: CreateSession,
    ) {}

    async execute(data: VerifyChallengeRequest): Promise<VerifyChallengeResponse> {
        this.logger.debug("Verify Challenge Use Case");

        const challenge = await this.tokenCache.fetch({ token: data.wallet_address, type: "challenge" });
        if (!challenge || challenge.nonce !== data.nonce) {
            throw new UnAuthorizedError("Invalid or expired challenge");
        }

        const valid = this.signatureVerifier.verify({
            message: challenge.message,
            signature: data.signature,
            address: data.wallet_address,
        });
        if (!valid) throw new UnAuthorizedError("Signature verification failed");

        // Challenges are single-use — consume it before issuing a session.
        await this.tokenCache.delete({ token: data.wallet_address, type: "challenge" });

        let user = await this.userRepo.getUserByWalletAddress(data.wallet_address);
        if (!user) {
            user = await this.userRepo.createUser({
                username: data.wallet_address.toLowerCase(),
                display_name: shortenAddress(data.wallet_address),
                wallet_address: data.wallet_address,
                device_tokens: [],
                is_online: false,
                status: userStatus.active,
                role: userRole.user,
            });
        }

        if (user.status === userStatus.deactivated) {
            throw new BadRequestError("Your account has been deactivated");
        }

        const tokens = await this.createSession.execute({
            id: user.id,
            wallet_address: user.wallet_address,
            username: user.username,
            role: user.role,
            status: user.status,
        });

        return { user, ...tokens };
    }
}
