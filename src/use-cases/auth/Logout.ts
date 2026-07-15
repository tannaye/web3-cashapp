import { Logger } from "@domain/types/Common";
import { TokenCacheInterface } from "@domain/interfaces/cache/TokenCacheInterface";

export interface LogoutRequest {
    api_token: string;
}

export class Logout {
    constructor(
        private readonly logger: Logger,
        private readonly tokenCache: TokenCacheInterface,
    ) {}

    async execute(data: LogoutRequest): Promise<void> {
        this.logger.debug("Logout Use Case");
        await this.tokenCache.delete({ type: "api", token: data.api_token });
    }
}
