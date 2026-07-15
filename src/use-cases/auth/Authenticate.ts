import { Logger } from "@domain/types/Common";
import { JWT } from "@domain/interfaces/cryptography/JWT";
import { TokenCacheInterface } from "@domain/interfaces/cache/TokenCacheInterface";
import { VerifyToken } from "@use-cases/auth/VerifyToken";
import UnAuthorizedError from "@domain/errors/UnAuthorizedError";
import BadRequestError from "@domain/errors/BadRequestError";
import { userStatus } from "@domain/entities/User";

export interface AuthenticateRequest {
    token: string;
    api_token: string;
}

export interface AuthenticateResponse {
    id: string;
    wallet_address: string;
    username: string;
    role: string;
    status: string;
}

export class Authenticate {
    private readonly verifyToken: VerifyToken;

    constructor(
        private readonly logger: Logger,
        private readonly jwt: JWT,
        private readonly tokenCache: TokenCacheInterface,
    ) {
        this.verifyToken = new VerifyToken(logger, tokenCache);
    }

    async execute(data: AuthenticateRequest): Promise<AuthenticateResponse> {
        this.logger.debug("Authenticate Use Case");

        let jsonString: string;
        try {
            jsonString = await this.jwt.verify(data.token);
        } catch {
            throw new UnAuthorizedError("Session expired");
        }

        const jwtData = JSON.parse(jsonString);

        let tokenData: Record<string, any>;
        try {
            tokenData = await this.verifyToken.execute({ type: "api", token: data.api_token });
        } catch (e) {
            throw new UnAuthorizedError((e as Error).message);
        }

        if (jwtData.id !== tokenData.id) throw new UnAuthorizedError("Invalid api token");

        if (tokenData.status === userStatus.deactivated) {
            throw new BadRequestError("Your account has been deactivated");
        }

        return {
            id: tokenData.id,
            wallet_address: tokenData.wallet_address,
            username: tokenData.username,
            role: tokenData.role,
            status: tokenData.status,
        };
    }
}
