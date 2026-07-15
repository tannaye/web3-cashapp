import { Logger } from "@domain/types/Common";
import { TokenCacheInterface } from "@domain/interfaces/cache/TokenCacheInterface";
import { UserRepositoryInterface } from "@domain/interfaces/repositories/UserRepositoryInterface";
import { VerifyToken } from "@use-cases/auth/VerifyToken";
import { CreateSession, SessionTokens } from "@use-cases/auth/CreateSession";
import { userStatus } from "@domain/entities/User";
import UnAuthorizedError from "@domain/errors/UnAuthorizedError";
import BadRequestError from "@domain/errors/BadRequestError";

export interface RefreshSessionRequest {
    refresh_token: string;
}

export type RefreshSessionResponse = SessionTokens;

export class RefreshSession {
    private readonly verifyToken: VerifyToken;

    constructor(
        private readonly logger: Logger,
        private readonly tokenCache: TokenCacheInterface,
        private readonly userRepo: UserRepositoryInterface,
        private readonly createSession: CreateSession,
    ) {
        this.verifyToken = new VerifyToken(logger, tokenCache);
    }

    async execute(data: RefreshSessionRequest): Promise<RefreshSessionResponse> {
        this.logger.debug("Refresh Session Use Case");

        let tokenData: Record<string, any>;
        try {
            tokenData = await this.verifyToken.execute({ type: "refresh", token: data.refresh_token });
        } catch {
            throw new UnAuthorizedError("Invalid or expired refresh token");
        }

        const user = await this.userRepo.getUserById(tokenData.id);
        if (!user) throw new UnAuthorizedError("User not found");
        if (user.status === userStatus.deactivated) {
            throw new BadRequestError("Your account has been deactivated");
        }

        // Rotate the refresh token — the old one is single-use.
        await this.tokenCache.delete({ type: "refresh", token: data.refresh_token });

        return this.createSession.execute({
            id: user.id,
            wallet_address: user.wallet_address,
            username: user.username,
            role: user.role,
            status: user.status,
        });
    }
}
