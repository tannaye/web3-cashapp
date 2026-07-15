import { HttpRequest } from "@adapters/controllers/interfaces/HttpRequest";
import { HttpResponse } from "@adapters/controllers/interfaces/HttpResponse";
import { badRequest, handleError, success, noContent } from "@adapters/controllers/helpers/http";
import { Logger } from "@domain/types/Common";
import { Authenticate, AuthenticateResponse } from "@use-cases/auth/Authenticate";
import { AuthValidator } from "@adapters/validators/AuthValidator";
import { RequestChallenge, RequestChallengeRequest, RequestChallengeResponse } from "@use-cases/auth/RequestChallenge";
import { VerifyChallenge, VerifyChallengeRequest, VerifyChallengeResponse } from "@use-cases/auth/VerifyChallenge";
import { RefreshSession, RefreshSessionRequest, RefreshSessionResponse } from "@use-cases/auth/RefreshSession";
import { Logout } from "@use-cases/auth/Logout";

export class AuthController {
    constructor(
        private readonly logger: Logger,
        private readonly authenticateUseCase: Authenticate,
        private readonly requestChallengeUseCase: RequestChallenge,
        private readonly verifyChallengeUseCase: VerifyChallenge,
        private readonly refreshSessionUseCase: RefreshSession,
        private readonly logoutUseCase: Logout,
    ) {}

    /**
     * Middleware handler — validates the Bearer token and attaches the resolved
     * user to the request so downstream handlers can read `req.user`.
     *
     * @param req - Must carry `Authorization: Bearer <token>` and `x-api-token`
     * @returns 200 with `{ user }` on success (picked up by expressMiddlewareAdapter), or 401/400
     */
    async authenticate(
        req: HttpRequest<undefined, undefined, { authorization: string; "x-api-token": string }>,
    ): Promise<HttpResponse<{ user: AuthenticateResponse } | Error>> {
        try {
            const err = AuthValidator.validateAuthenticate({
                token: req.headers!.authorization,
                api_token: req.headers!["x-api-token"],
            });
            if (err) return badRequest(err);

            const [, authToken] = req.headers!.authorization.split(" ");
            const user = await this.authenticateUseCase.execute({
                token: authToken,
                api_token: req.headers!["x-api-token"],
            });

            return success({ user });
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Issues a short-lived sign-in challenge for a wallet address. The client
     * signs the returned `message` locally with the wallet's private key.
     *
     * @param req - Body must contain `wallet_address` (base58 Solana public key)
     * @returns 200 with `{ wallet_address, nonce, message, expires_in_minutes }`
     */
    async requestChallenge(
        req: HttpRequest<RequestChallengeRequest>,
    ): Promise<HttpResponse<RequestChallengeResponse | Error>> {
        try {
            const error = AuthValidator.validateRequestChallenge(req.body);
            if (error) return badRequest(error);
            const response = await this.requestChallengeUseCase.execute(req.body!);
            return success(response);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Verifies a signed challenge, creating the user on first sign-in, and
     * issues the access token + API token + refresh token trio.
     *
     * @param req - Body must contain `wallet_address`, `signature` (base58), and `nonce`
     * @returns 200 with `{ user, token, api_token, refresh_token }`
     */
    async verifyChallenge(
        req: HttpRequest<VerifyChallengeRequest>,
    ): Promise<HttpResponse<VerifyChallengeResponse | Error>> {
        try {
            const error = AuthValidator.validateVerifyChallenge(req.body);
            if (error) return badRequest(error);
            const response = await this.verifyChallengeUseCase.execute(req.body!);
            return success(response);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Rotates a refresh token into a fresh access token + API token + refresh token trio.
     *
     * @param req - Body must contain `refresh_token`
     * @returns 200 with `{ token, api_token, refresh_token }`
     */
    async refreshSession(
        req: HttpRequest<RefreshSessionRequest>,
    ): Promise<HttpResponse<RefreshSessionResponse | Error>> {
        try {
            const error = AuthValidator.validateRefreshSession(req.body);
            if (error) return badRequest(error);
            const response = await this.refreshSessionUseCase.execute(req.body!);
            return success(response);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Revokes the caller's API token from the Redis token cache.
     *
     * @param req - Must carry `x-api-token` header and an authenticated user
     * @returns 204 No Content on success
     */
    async logout(
        req: HttpRequest<undefined, undefined, { "x-api-token": string }, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<undefined | Error>> {
        try {
            const error = AuthValidator.validateLogout({ token: req.headers!["x-api-token"] });
            if (error) return badRequest(error);
            await this.logoutUseCase.execute({ api_token: req.headers!["x-api-token"] });
            return noContent();
        } catch (e) {
            return handleError(e);
        }
    }
}
