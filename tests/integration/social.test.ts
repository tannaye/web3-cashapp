import request from "supertest";
import { authed, createTestApp, createWallet, signIn, SessionTokens, TestApp } from "../helpers/testApp";

describe("Users / Contacts / Chats / Messages API", () => {
    let testApp: TestApp;
    let alice: { user: any; tokens: SessionTokens };
    let bob: { user: any; tokens: SessionTokens };

    beforeAll(async () => {
        testApp = await createTestApp();
        alice = await signIn(testApp.app, createWallet());
        bob = await signIn(testApp.app, createWallet());

        await authed(request(testApp.app).patch("/api/users/profile"), alice.tokens).send({
            username: "alice",
            display_name: "Alice",
        });
        await authed(request(testApp.app).patch("/api/users/profile"), bob.tokens).send({
            username: "bob",
            display_name: "Bob",
        });
    });
    afterAll(() => testApp.stop());

    it("username conflicts return 409", async () => {
        const res = await authed(request(testApp.app).patch("/api/users/profile"), bob.tokens).send({
            username: "ALICE",
        });
        expect(res.status).toBe(409);
    });

    it("search finds others and public profiles hide private fields", async () => {
        const search = await authed(request(testApp.app).get("/api/users/search?q=ali"), bob.tokens);
        expect(search.status).toBe(200);
        expect(search.body.data.data.map((u: any) => u.username)).toContain("alice");

        const profile = await authed(request(testApp.app).get("/api/users/ALICE"), bob.tokens);
        expect(profile.status).toBe(200);
        expect(profile.body.data.device_tokens).toBeUndefined();
        expect(profile.body.data.role).toBeUndefined();
    });

    it("contacts: add, 409 duplicate, favorite toggle, remove", async () => {
        const added = await authed(request(testApp.app).post("/api/contacts"), alice.tokens).send({
            user_id: bob.user.id,
        });
        expect(added.status).toBe(201);

        const dup = await authed(request(testApp.app).post("/api/contacts"), alice.tokens).send({
            user_id: bob.user.id,
        });
        expect(dup.status).toBe(409);

        const favorited = await authed(
            request(testApp.app).patch(`/api/contacts/${added.body.data.id}/favorite`),
            alice.tokens,
        ).send({});
        expect(favorited.body.data.is_favorite).toBe(true);

        const list = await authed(request(testApp.app).get("/api/contacts?filter=favorites"), alice.tokens);
        expect(list.body.data.total).toBe(1);
        expect(list.body.data.data[0].contact_user.username).toBe("bob");

        const removed = await authed(request(testApp.app).delete(`/api/contacts/${added.body.data.id}`), alice.tokens);
        expect(removed.status).toBe(204);
    });

    it("full chat flow: open (dedup), message, unread, read receipts, edit, reaction, delete", async () => {
        const opened = await authed(request(testApp.app).post("/api/chats"), alice.tokens).send({
            user_id: bob.user.id,
        });
        expect(opened.status).toBe(201);
        const chatId = opened.body.data.id;

        const reopened = await authed(request(testApp.app).post("/api/chats"), bob.tokens).send({
            user_id: alice.user.id,
        });
        expect(reopened.status).toBe(200);
        expect(reopened.body.data.id).toBe(chatId);

        const sent = await authed(request(testApp.app).post("/api/messages"), alice.tokens).send({
            chat_id: chatId,
            text: "gm bob",
        });
        expect(sent.status).toBe(201);
        const messageId = sent.body.data.id;

        // Bob sees the chat with an unread count and the preview.
        const bobChats = await authed(request(testApp.app).get("/api/chats"), bob.tokens);
        expect(bobChats.body.data.data[0].unread_count).toBe(1);
        expect(bobChats.body.data.data[0].last_message.text).toBe("gm bob");
        expect(bobChats.body.data.data[0].other_user.username).toBe("alice");

        // Bob reads — receipts stamped, counter reset.
        const read = await authed(request(testApp.app).patch(`/api/messages/${chatId}/read`), bob.tokens);
        expect(read.body.data.read).toBe(1);
        expect((await authed(request(testApp.app).get("/api/chats"), bob.tokens)).body.data.data[0].unread_count).toBe(
            0,
        );

        // Edit (sender only) + reaction + reply.
        expect(
            (await authed(request(testApp.app).patch(`/api/messages/${messageId}`), bob.tokens).send({ text: "x" }))
                .status,
        ).toBe(403);

        const edited = await authed(request(testApp.app).patch(`/api/messages/${messageId}`), alice.tokens).send({
            text: "gm bob!",
        });
        expect(edited.body.data.edited_at).toBeTruthy();

        const reacted = await authed(
            request(testApp.app).post(`/api/messages/${messageId}/reactions`),
            bob.tokens,
        ).send({ emoji: "🔥" });
        expect(reacted.body.data.reactions).toHaveLength(1);

        const reply = await authed(request(testApp.app).post("/api/messages"), bob.tokens).send({
            chat_id: chatId,
            text: "gm alice",
            reply_to: messageId,
        });
        expect(reply.status).toBe(201);

        const listed = await authed(request(testApp.app).get(`/api/messages/${chatId}`), alice.tokens);
        expect(listed.body.data.total).toBe(2);
        expect(listed.body.data.data[0].reply_to_message.text).toBe("gm bob!");

        // Delete for everyone tombstones content.
        await authed(request(testApp.app).delete(`/api/messages/${messageId}`), alice.tokens).send({
            for_everyone: true,
        });
        const afterDelete = await authed(request(testApp.app).get(`/api/messages/${chatId}`), bob.tokens);
        const tombstone = afterDelete.body.data.data.find((m: any) => m.id === messageId);
        expect(tombstone.deleted_for_everyone).toBe(true);
        expect(tombstone.text).toBeUndefined();
    });

    it("blocking prevents new chats and messages", async () => {
        const carol = await signIn(testApp.app, createWallet());

        await authed(request(testApp.app).post("/api/contacts/block"), carol.tokens).send({
            user_id: alice.user.id,
        });

        const res = await authed(request(testApp.app).post("/api/chats"), alice.tokens).send({
            user_id: carol.user.id,
        });
        expect(res.status).toBe(403);
    });
});
