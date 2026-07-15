import request from "supertest";
import { authed, createTestApp, createWallet, signIn, signMessage, TestApp } from "../helpers/testApp";

describe("Auth API", () => {
    let testApp: TestApp;

    beforeAll(async () => {
        testApp = await createTestApp();
    });
    afterAll(() => testApp.stop());

    it("signs in a new wallet: challenge → verify → tokens + user", async () => {
        const wallet = createWallet();
        const { user, tokens } = await signIn(testApp.app, wallet);

        expect(user.wallet_address).toBe(wallet.publicKey.toBase58());
        expect(user.username).toBe(wallet.publicKey.toBase58().toLowerCase());
        expect(tokens.token).toBeTruthy();
        expect(tokens.api_token).toBeTruthy();
        expect(tokens.refresh_token).toBeTruthy();
    });

    it("rejects a bad wallet address on challenge", async () => {
        const res = await request(testApp.app)
            .post("/api/auth/challenge")
            .send({ wallet_address: "x".repeat(40) });
        expect(res.status).toBe(400);
    });

    it("challenges are single-use", async () => {
        const wallet = createWallet();
        const address = wallet.publicKey.toBase58();

        const challenge = await request(testApp.app).post("/api/auth/challenge").send({ wallet_address: address });
        const body = {
            wallet_address: address,
            signature: signMessage(wallet, challenge.body.data.message),
            nonce: challenge.body.data.nonce,
        };

        expect((await request(testApp.app).post("/api/auth/verify").send(body)).status).toBe(200);
        expect((await request(testApp.app).post("/api/auth/verify").send(body)).status).toBe(401);
    });

    it("rejects a signature from the wrong wallet", async () => {
        const wallet = createWallet();
        const impostor = createWallet();
        const address = wallet.publicKey.toBase58();

        const challenge = await request(testApp.app).post("/api/auth/challenge").send({ wallet_address: address });
        const res = await request(testApp.app)
            .post("/api/auth/verify")
            .send({
                wallet_address: address,
                signature: signMessage(impostor, challenge.body.data.message),
                nonce: challenge.body.data.nonce,
            });

        expect(res.status).toBe(401);
    });

    it("refresh rotates tokens and revokes the old refresh token", async () => {
        const { tokens } = await signIn(testApp.app, createWallet());

        const refreshed = await request(testApp.app)
            .post("/api/auth/refresh")
            .send({ refresh_token: tokens.refresh_token });
        expect(refreshed.status).toBe(200);
        expect(refreshed.body.data.token).toBeTruthy();

        const reused = await request(testApp.app)
            .post("/api/auth/refresh")
            .send({ refresh_token: tokens.refresh_token });
        expect(reused.status).toBe(401);
    });

    it("logout revokes the api token", async () => {
        const { tokens } = await signIn(testApp.app, createWallet());

        expect((await authed(request(testApp.app).get("/api/users/me"), tokens)).status).toBe(200);
        expect((await authed(request(testApp.app).post("/api/auth/logout"), tokens)).status).toBe(204);
        expect((await authed(request(testApp.app).get("/api/users/me"), tokens)).status).toBe(401);
    });

    it("protected routes reject missing credentials", async () => {
        const res = await request(testApp.app).get("/api/users/me");
        expect(res.status).toBe(400);
    });
});
