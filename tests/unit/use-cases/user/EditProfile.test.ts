import { EditProfile } from "@use-cases/user/EditProfile";
import { User, userRole, userStatus } from "@domain/entities/User";
import ConflictError from "@domain/errors/ConflictError";
import { mockLogger } from "../../../helpers/mocks";

const ME = "aaaaaaaaaaaaaaaaaaaaaaaa";

const user = (id: string, username: string): User =>
    new User({
        id,
        created_at: new Date(),
        username,
        display_name: "User",
        wallet_address: "wallet",
        device_tokens: [],
        is_online: false,
        status: userStatus.active,
        role: userRole.user,
    } as any);

describe("EditProfile", () => {
    const userRepo = {
        createUser: jest.fn(),
        getUserById: jest.fn(),
        getUserByWalletAddress: jest.fn(),
        getUserByUsername: jest.fn(),
        editUser: jest.fn(),
        searchUsers: jest.fn(),
        addDeviceToken: jest.fn(),
        removeDeviceToken: jest.fn(),
    };
    const useCase = new EditProfile(mockLogger(), userRepo);

    beforeEach(() => {
        jest.clearAllMocks();
        userRepo.editUser.mockImplementation(async (id: string, data: any) => user(id, data.username ?? "old"));
    });

    it("lowercases usernames before saving", async () => {
        userRepo.getUserByUsername.mockResolvedValue(null);

        await useCase.execute({ id: ME, data: { username: "Satoshi_01" } });

        expect(userRepo.getUserByUsername).toHaveBeenCalledWith("satoshi_01");
        expect(userRepo.editUser).toHaveBeenCalledWith(ME, expect.objectContaining({ username: "satoshi_01" }));
    });

    it("409s when the username belongs to someone else", async () => {
        userRepo.getUserByUsername.mockResolvedValue(user("b".repeat(24), "satoshi_01"));

        await expect(useCase.execute({ id: ME, data: { username: "satoshi_01" } })).rejects.toThrow(ConflictError);
        expect(userRepo.editUser).not.toHaveBeenCalled();
    });

    it("allows re-saving my own username", async () => {
        userRepo.getUserByUsername.mockResolvedValue(user(ME, "satoshi_01"));

        await expect(useCase.execute({ id: ME, data: { username: "satoshi_01" } })).resolves.toBeInstanceOf(User);
    });
});
