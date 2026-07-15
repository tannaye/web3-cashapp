import { UserRepo } from "@adapters/repositories/UserRepo";
import { userRole, userStatus } from "@domain/entities/User";
import { clearCollections, connectTestMongo, disconnectTestMongo } from "../helpers/mongo";
import { mockLogger } from "../helpers/mocks";

const seed = (repo: UserRepo, username: string, wallet: string) =>
    repo.createUser({
        username,
        display_name: username,
        wallet_address: wallet,
        device_tokens: [],
        is_online: false,
        status: userStatus.active,
        role: userRole.user,
    });

describe("UserRepo", () => {
    const repo = new UserRepo(mockLogger());

    beforeAll(connectTestMongo);
    afterAll(disconnectTestMongo);
    beforeEach(clearCollections);

    it("creates users and finds them by wallet address and username", async () => {
        const created = await seed(repo, "alice", "WalletA");

        expect((await repo.getUserByWalletAddress("WalletA"))?.id).toBe(created.id);
        expect((await repo.getUserByUsername("alice"))?.id).toBe(created.id);
        expect(await repo.getUserByWalletAddress("WalletB")).toBeNull();
    });

    it("lowercases usernames at the schema level", async () => {
        await seed(repo, "Alice_01", "WalletA");
        expect((await repo.getUserByUsername("alice_01"))?.username).toBe("alice_01");
    });

    it("enforces wallet uniqueness", async () => {
        await seed(repo, "alice", "WalletA");
        await expect(seed(repo, "alice2", "WalletA")).rejects.toMatchObject({ code: 11000 });
    });

    it("searches by username/display name, excluding the requester and private fields", async () => {
        const alice = await seed(repo, "alice", "WalletA");
        await seed(repo, "alicia", "WalletB");
        await seed(repo, "bob", "WalletC");

        const result = await repo.searchUsers("ali", alice.id, { pagination: { page: 1, limit: 10 } });

        expect(result.total).toBe(1);
        expect(result.data[0].username).toBe("alicia");
        expect((result.data[0] as any).device_tokens).toEqual([]);
    });

    it("adds and removes device tokens idempotently", async () => {
        const alice = await seed(repo, "alice", "WalletA");

        await repo.addDeviceToken(alice.id, "token-1");
        await repo.addDeviceToken(alice.id, "token-1");
        expect((await repo.getUserById(alice.id))?.device_tokens).toEqual(["token-1"]);

        await repo.removeDeviceToken(alice.id, "token-1");
        expect((await repo.getUserById(alice.id))?.device_tokens).toEqual([]);
    });
});
