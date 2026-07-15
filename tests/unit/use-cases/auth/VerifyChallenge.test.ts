import { VerifyChallenge } from "@use-cases/auth/VerifyChallenge";
import { CreateSession } from "@use-cases/auth/CreateSession";
import { User, userRole, userStatus } from "@domain/entities/User";
import UnAuthorizedError from "@domain/errors/UnAuthorizedError";
import BadRequestError from "@domain/errors/BadRequestError";
import { mockLogger } from "../../../helpers/mocks";

const WALLET = "4Nd1mYQFsVh4nN2K5xU8DfbP7uKQhXWn3sT9YbGmC2Pz";

const user = (props: Partial<User> = {}): User =>
    new User({
        id: "665f1c2ab79e2d0012345678",
        created_at: new Date(),
        username: WALLET.toLowerCase(),
        display_name: "4Nd1…C2Pz",
        wallet_address: WALLET,
        device_tokens: [],
        is_online: false,
        status: userStatus.active,
        role: userRole.user,
        ...props,
    } as any);

describe("VerifyChallenge", () => {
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
    const tokenCache = { create: jest.fn(), delete: jest.fn(), fetch: jest.fn(), edit: jest.fn() };
    const signatureVerifier = { verify: jest.fn(), isValidAddress: jest.fn() };
    const createSession = {
        execute: jest.fn().mockResolvedValue({ token: "t", api_token: "a", refresh_token: "r" }),
    } as unknown as CreateSession;

    const useCase = new VerifyChallenge(mockLogger(), userRepo, tokenCache, signatureVerifier, createSession);

    const request = { wallet_address: WALLET, signature: "sig", nonce: "nonce-1" };

    beforeEach(() => {
        jest.clearAllMocks();
        tokenCache.fetch.mockResolvedValue({ nonce: "nonce-1", message: "msg" });
        signatureVerifier.verify.mockReturnValue(true);
    });

    it("creates the user on first sign-in and issues tokens", async () => {
        userRepo.getUserByWalletAddress.mockResolvedValue(null);
        userRepo.createUser.mockResolvedValue(user());

        const res = await useCase.execute(request);

        expect(userRepo.createUser).toHaveBeenCalledWith(
            expect.objectContaining({ wallet_address: WALLET, username: WALLET.toLowerCase() }),
        );
        expect(res.token).toBe("t");
        expect(res.user.wallet_address).toBe(WALLET);
    });

    it("consumes the challenge so it cannot be replayed", async () => {
        userRepo.getUserByWalletAddress.mockResolvedValue(user());

        await useCase.execute(request);

        expect(tokenCache.delete).toHaveBeenCalledWith({ token: WALLET, type: "challenge" });
    });

    it("rejects a missing or mismatched nonce", async () => {
        tokenCache.fetch.mockResolvedValue({ nonce: "other", message: "msg" });

        await expect(useCase.execute(request)).rejects.toThrow(UnAuthorizedError);
        expect(signatureVerifier.verify).not.toHaveBeenCalled();
    });

    it("rejects an invalid signature and keeps the challenge unconsumed", async () => {
        signatureVerifier.verify.mockReturnValue(false);

        await expect(useCase.execute(request)).rejects.toThrow(UnAuthorizedError);
        expect(tokenCache.delete).not.toHaveBeenCalled();
    });

    it("blocks deactivated accounts", async () => {
        userRepo.getUserByWalletAddress.mockResolvedValue(user({ status: userStatus.deactivated } as any));

        await expect(useCase.execute(request)).rejects.toThrow(BadRequestError);
    });
});
