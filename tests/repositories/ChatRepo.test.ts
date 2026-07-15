import { ChatRepo } from "@adapters/repositories/ChatRepo";
import { LastMessageSnapshot } from "@domain/entities/Chat";
import { clearCollections, connectTestMongo, disconnectTestMongo, newId } from "../helpers/mongo";
import { mockLogger } from "../helpers/mocks";

const snapshot = (id: string, text: string): LastMessageSnapshot => ({
    id,
    sender: newId(),
    type: "text",
    text,
    created_at: new Date(),
});

describe("ChatRepo", () => {
    const repo = new ChatRepo(mockLogger());
    let alice: string;
    let bob: string;

    beforeAll(connectTestMongo);
    afterAll(disconnectTestMongo);
    beforeEach(async () => {
        await clearCollections();
        alice = newId();
        bob = newId();
    });

    it("dedupes the pair regardless of argument order", async () => {
        const first = await repo.createChat(alice, bob);
        const second = await repo.createChat(bob, alice);

        expect(first.existed).toBe(false);
        expect(second.existed).toBe(true);
        expect(second.chat.id).toBe(first.chat.id);
    });

    it("only participants can fetch a chat", async () => {
        const { chat } = await repo.createChat(alice, bob);

        expect((await repo.getChatById(chat.id, alice))?.id).toBe(chat.id);
        expect(await repo.getChatById(chat.id, newId())).toBeNull();
    });

    it("setLastMessage stores the preview and increments only the receiver's unread count", async () => {
        const { chat } = await repo.createChat(alice, bob);

        await repo.setLastMessage(chat.id, snapshot(newId(), "hey"), bob);
        await repo.setLastMessage(chat.id, snapshot(newId(), "you there?"), bob);

        const reloaded = await repo.getChatById(chat.id, alice);
        expect(reloaded?.last_message?.text).toBe("you there?");
        expect(reloaded?.unread_counts[bob]).toBe(2);
        expect(reloaded?.unread_counts[alice]).toBeUndefined();

        await repo.resetUnread(chat.id, bob);
        expect((await repo.getChatById(chat.id, alice))?.unread_counts[bob]).toBe(0);
    });

    it("updateLastMessageSnapshot only applies when the message is still the latest", async () => {
        const { chat } = await repo.createChat(alice, bob);
        const latest = snapshot(newId(), "original");
        await repo.setLastMessage(chat.id, latest, bob);

        await repo.updateLastMessageSnapshot(chat.id, { ...latest, text: "edited" });
        expect((await repo.getChatById(chat.id, alice))?.last_message?.text).toBe("edited");

        // A stale message id must not clobber the snapshot.
        await repo.updateLastMessageSnapshot(chat.id, { ...snapshot(newId(), "stale"), id: newId() });
        expect((await repo.getChatById(chat.id, alice))?.last_message?.text).toBe("edited");
    });

    it("lists chats for a participant with the viewer's unread count resolved", async () => {
        const { chat } = await repo.createChat(alice, bob);
        await repo.setLastMessage(chat.id, snapshot(newId(), "hey"), bob);

        const forBob = await repo.listChats(bob, { pagination: { page: 1, limit: 10 } });
        expect(forBob.total).toBe(1);
        expect(forBob.data[0].unread_count).toBe(1);
        expect(forBob.data[0].other).toBe(alice);

        const forStranger = await repo.listChats(newId(), { pagination: { page: 1, limit: 10 } });
        expect(forStranger.total).toBe(0);
    });
});
