import { createClient, RedisClientType } from "redis";
import { Logger } from "@domain/types/Common";
import env from "@infra/config/env";

export class RedisConnection {
    private client?: RedisClientType;
    private static instance: RedisConnection;

    constructor(
        private readonly logger: Logger,
        private readonly url: string,
    ) {}

    static getInstance(logger: Logger): RedisConnection {
        if (!RedisConnection.instance) {
            RedisConnection.instance = new RedisConnection(logger, env.redisURI);
        }
        return RedisConnection.instance;
    }

    async connect(): Promise<void> {
        if (this.client) {
            return;
        }

        this.client = createClient({ url: this.url }) as RedisClientType;
        this.client.on("error", error => {
            this.logger.error("Redis error", error);
        });

        this.client.on("end", () => {
            this.logger.info("Redis disconnected");
        });

        this.client.on("connect", () => {
            this.logger.info("Redis connected");
        });

        await this.client.connect();
        this.logger.info("Redis created");
    }

    async getClient(): Promise<RedisClientType> {
        if (!this.client && this.url && this.logger) {
            await this.connect();
        }

        if (!this.client) {
            throw new Error("Redis is not connected");
        }

        return this.client;
    }

    /**
     * Returns a connected duplicate of the main client — needed where a
     * dedicated connection is required (e.g. Socket.IO adapter pub/sub).
     * Callers own the duplicate's lifecycle.
     */
    async getDuplicate(): Promise<RedisClientType> {
        const client = await this.getClient();
        const duplicate = client.duplicate() as RedisClientType;

        duplicate.on("error", error => {
            this.logger.error("Redis duplicate error", error);
        });

        await duplicate.connect();
        return duplicate;
    }
}
