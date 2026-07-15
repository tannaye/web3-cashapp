import { ContactRepo } from "@adapters/repositories/ContactRepo";
import { clearCollections, connectTestMongo, disconnectTestMongo, newId } from "../helpers/mongo";
import { mockLogger } from "../helpers/mocks";

describe("ContactRepo", () => {
    const repo = new ContactRepo(mockLogger());
    let owner: string;
    let friend: string;

    beforeAll(connectTestMongo);
    afterAll(disconnectTestMongo);
    beforeEach(async () => {
        await clearCollections();
        owner = newId();
        friend = newId();
    });

    it("adds a contact once; re-adding reports it existed", async () => {
        const first = await repo.addContact(owner, friend);
        const second = await repo.addContact(owner, friend);

        expect(first.existed).toBe(false);
        expect(second.existed).toBe(true);
        expect(second.contact.id).toBe(first.contact.id);
    });

    it("restores a removed contact on re-add, resetting flags", async () => {
        const { contact } = await repo.addContact(owner, friend);
        await repo.editContact(contact.id, owner, { is_favorite: true } as any);
        await repo.removeContact(contact.id, owner);
        expect(await repo.getContactById(contact.id, owner)).toBeNull();

        const readded = await repo.addContact(owner, friend);

        expect(readded.existed).toBe(false);
        expect(readded.contact.id).toBe(contact.id); // same row, unique pair preserved
        expect(readded.contact.is_favorite).toBe(false);
    });

    it("scopes reads and edits to the owner", async () => {
        const { contact } = await repo.addContact(owner, friend);
        expect(await repo.getContactById(contact.id, friend)).toBeNull();
        expect(await repo.editContact(contact.id, friend, { is_favorite: true } as any)).toBeNull();
    });

    it("blocking a stranger creates the row; isBlocked reflects it", async () => {
        expect(await repo.isBlocked(owner, friend)).toBe(false);

        await repo.setBlocked(owner, friend, true);
        expect(await repo.isBlocked(owner, friend)).toBe(true);
        // Blocking is directional.
        expect(await repo.isBlocked(friend, owner)).toBe(false);

        await repo.setBlocked(owner, friend, false);
        expect(await repo.isBlocked(owner, friend)).toBe(false);
    });

    it("filters lists: default hides blocked, favorites/blocked/recent select correctly", async () => {
        const other = newId();
        const { contact: c1 } = await repo.addContact(owner, friend);
        await repo.addContact(owner, other);
        await repo.editContact(c1.id, owner, { is_favorite: true } as any);
        await repo.setBlocked(owner, other, true);
        await repo.touchInteraction(owner, friend);

        const all = await repo.listContacts(owner, "all", { pagination: { page: 1, limit: 10 } });
        const favorites = await repo.listContacts(owner, "favorites", { pagination: { page: 1, limit: 10 } });
        const blocked = await repo.listContacts(owner, "blocked", { pagination: { page: 1, limit: 10 } });
        const recent = await repo.listContacts(owner, "recent", { pagination: { page: 1, limit: 10 } });

        expect(all.total).toBe(1); // blocked contact hidden from the default list
        expect(favorites.data.map(c => c.id)).toEqual([c1.id]);
        expect(blocked.total).toBe(1);
        expect(recent.data.map(c => c.id)).toEqual([c1.id]);
    });
});
