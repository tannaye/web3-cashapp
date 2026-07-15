import validator from "@infra/validatorjs/validator";

export class UserValidator {
    static validateEditProfile(data: any): Error | null {
        try {
            validator.validate(data, {
                username: "string|regex:/^[a-zA-Z0-9_]{3,20}$/",
                display_name: "string|min:1|max:50",
                avatar: "string|url",
                bio: "string|max:160",
            });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validateSearch(data: any): Error | null {
        try {
            validator.validate(data, {
                search: "required|string|min:2",
                page: "integer|min:1",
                limit: "integer|min:1|max:50",
            });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validateFetchByUsername(data: any): Error | null {
        try {
            validator.validate(data, { username: "required|string|min:3|max:44" });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }
}
