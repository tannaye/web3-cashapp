import rateLimit, { RateLimitRequestHandler } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";

type SendCommand = (...args: string[]) => Promise<any>;

let redisSendCommand: SendCommand | undefined;

/**
 * Wires the limiters to Redis. Called once at startup (server.ts) after the
 * Redis connection is up — counters then survive restarts and are shared
 * across instances. Store errors never block traffic (`passOnStoreError`).
 */
export const initRateLimiterStore = (sendCommand: SendCommand): void => {
    redisSendCommand = sendCommand;
};

const redisStore = (prefix: string): RedisStore =>
    new RedisStore({
        prefix,
        // Resolved per command so the store can be created before Redis connects.
        sendCommand: (...args: string[]) => {
            if (!redisSendCommand) throw new Error("Rate limiter Redis store not initialized");
            return redisSendCommand(...args);
        },
    });

/**
 * Strict limiter for sensitive auth endpoints (challenge, verify, refresh).
 * Allows 10 requests per IP per 15 minutes.
 */
export const authLimiter: RateLimitRequestHandler = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    passOnStoreError: true,
    store: redisStore("rl:auth:"),
    message: { error: true, message: "Too many requests, please try again later." },
});

/**
 * General API limiter applied to all routes.
 * Allows 100 requests per IP per 15 minutes.
 */
export const apiLimiter: RateLimitRequestHandler = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: true,
    legacyHeaders: false,
    passOnStoreError: true,
    store: redisStore("rl:api:"),
    message: { error: true, message: "Too many requests, please try again later." },
});
