import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { Express } from "express";
import request from "supertest";
import { Keypair } from "@solana/web3.js";
import nacl from "tweetnacl";
import bs58 from "bs58";
import { App } from "@main/app";
import { Container, setupContainer } from "@main/config/container";
import { RedisConnection } from "@infra/redis/client";

export interface TestApp {
    app: Express;
    container: Container;
    stop(): Promise<void>;
}

export interface SessionTokens {
    token: string;
    api_token: string;
    refresh_token: string;
}

/**
 * Boots the full HTTP app against an in-memory MongoDB and the test Redis db.
 * `overrides` runs before initialization — use registerInstance to swap infra
 * (e.g. a fake Blockchain) since instances win over factories in the container.
 */
export const createTestApp = async (overrides?: (container: Container) => void): Promise<TestApp> => {
    const mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri("solana-cashapp-test"));

    const container = setupContainer();
    if (overrides) overrides(container);

    const cache = container.resolve<RedisConnection>("Cache");
    const client = await cache.getClient();
    await client.flushDb();

    const app = new App(container);
    await app.initialize();

    return {
        app: app.getApp(),
        container,
        stop: async () => {
            await mongoose.disconnect();
            await mongod.stop();
            client.destroy();
        },
    };
};

export const createWallet = (): Keypair => Keypair.generate();

export const signMessage = (keypair: Keypair, message: string): string =>
    bs58.encode(nacl.sign.detached(new TextEncoder().encode(message), keypair.secretKey));

/** Full wallet sign-in: challenge → local sign → verify. */
export const signIn = async (app: Express, keypair: Keypair): Promise<{ user: any; tokens: SessionTokens }> => {
    const address = keypair.publicKey.toBase58();

    const challenge = await request(app).post("/api/auth/challenge").send({ wallet_address: address });
    if (challenge.status !== 200) throw new Error(`challenge failed: ${JSON.stringify(challenge.body)}`);

    const verify = await request(app)
        .post("/api/auth/verify")
        .send({
            wallet_address: address,
            signature: signMessage(keypair, challenge.body.data.message),
            nonce: challenge.body.data.nonce,
        });
    if (verify.status !== 200) throw new Error(`verify failed: ${JSON.stringify(verify.body)}`);

    const { user, ...tokens } = verify.body.data;
    return { user, tokens };
};

/** Attaches the auth header pair to a supertest request. */
export const authed = (req: request.Test, tokens: SessionTokens): request.Test =>
    req.set("Authorization", `Bearer ${tokens.token}`).set("x-api-token", tokens.api_token);
