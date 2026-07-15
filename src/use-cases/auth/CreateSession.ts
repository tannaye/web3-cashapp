import { Logger } from "@domain/types/Common";
import { JWT } from "@domain/interfaces/cryptography/JWT";
import { TokenCacheInterface } from "@domain/interfaces/cache/TokenCacheInterface";
import { CreateToken } from "@use-cases/auth/CreateToken";
import { apiTokenTtlMinutes, refreshTokenTtlMinutes } from "@infra/config/env";

export interface SessionPayload {
    id: string;
    wallet_address: string;
    username: string;
    role: string;
    status: string;
}

export interface SessionTokens {
    token: string;
    api_token: string;
    refresh_token: string;
}

/**
 * Issues the token trio used across the app: a JWT access `token`, a Redis-backed
 * `api_token` (checked on every authenticated request by {@link Authenticate}),
 * and a longer-lived `refresh_token`. Shared by wallet verification and refresh.
 */
export class CreateSession {
    private readonly createToken: CreateToken;

    constructor(
        private readonly logger: Logger,
        private readonly jwt: JWT,
        private readonly tokenCache: TokenCacheInterface,
    ) {
        // CreateToken is a close collaborator — instantiated here intentionally.
        this.createToken = new CreateToken(logger, tokenCache);
    }

    async execute(payload: SessionPayload): Promise<SessionTokens> {
        this.logger.debug("Create Session Use Case");

        const [token, apiToken, refreshToken] = await Promise.all([
            this.jwt.generate(JSON.stringify(payload)),
            this.createToken.execute({ data: payload, type: "api", exp: apiTokenTtlMinutes }),
            this.createToken.execute({ data: payload, type: "refresh", exp: refreshTokenTtlMinutes }),
        ]);

        return { token, api_token: apiToken, refresh_token: refreshToken };
    }
}
