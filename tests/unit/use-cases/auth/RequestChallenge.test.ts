import { RequestChallenge } from "@use-cases/auth/RequestChallenge";
import BadRequestError from "@domain/errors/BadRequestError";
import { mockLogger } from "../../../helpers/mocks";

describe("RequestChallenge", () => {
    const tokenCache = { create: jest.fn(), delete: jest.fn(), fetch: jest.fn(), edit: jest.fn() };
    const signatureVerifier = { verify: jest.fn(), isValidAddress: jest.fn() };
    const useCase = new RequestChallenge(mockLogger(), tokenCache, signatureVerifier);

    beforeEach(() => jest.clearAllMocks());

    it("stores a nonce keyed by wallet and returns the message to sign", async () => {
        signatureVerifier.isValidAddress.mockReturnValue(true);

        const res = await useCase.execute({ wallet_address: "SomeValidWallet" });

        expect(res.nonce).toHaveLength(32);
        expect(res.message).toContain("SomeValidWallet");
        expect(res.message).toContain(res.nonce);
        expect(tokenCache.create).toHaveBeenCalledWith(
            expect.objectContaining({ token: "SomeValidWallet", type: "challenge" }),
        );
    });

    it("rejects invalid wallet addresses", async () => {
        signatureVerifier.isValidAddress.mockReturnValue(false);

        await expect(useCase.execute({ wallet_address: "bogus" })).rejects.toThrow(BadRequestError);
        expect(tokenCache.create).not.toHaveBeenCalled();
    });
});
