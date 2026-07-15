import validator from "@infra/validatorjs/validator";

export class AuthValidator {
    static validateRequestChallenge(data: any): Error | null {
        try {
            validator.validate(data, {
                wallet_address: "required|string|min:32|max:44",
            });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validateVerifyChallenge(data: any): Error | null {
        try {
            validator.validate(data, {
                wallet_address: "required|string|min:32|max:44",
                signature: "required|string",
                nonce: "required|string",
            });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validateRefreshSession(data: any): Error | null {
        try {
            validator.validate(data, { refresh_token: "required|string" });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validateAuthenticate(data: any): Error | null {
        try {
            validator.validate(data, {
                token: "required|string",
                api_token: "required|string",
            });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validateLogout(data: any): Error | null {
        try {
            validator.validate(data, { token: "required|string" });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }
}
