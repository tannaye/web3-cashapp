import validator from "@infra/validatorjs/validator";

export class ContactValidator {
    static validateAdd(data: any): Error | null {
        try {
            validator.validate(data, {
                user_id: "required|string|regex:/^[a-f0-9]{24}$/i",
            });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validateList(data: any): Error | null {
        try {
            validator.validate(data, {
                filter: "string|in:all,favorites,recent,blocked",
                page: "integer|min:1",
                limit: "integer|min:1|max:50",
            });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validateContactId(data: any): Error | null {
        try {
            validator.validate(data, { id: "required|string|regex:/^[a-f0-9]{24}$/i" });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validateFavorite(data: any): Error | null {
        try {
            validator.validate(data, { favorite: "boolean" });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validateBlock(data: any): Error | null {
        try {
            validator.validate(data, { user_id: "required|string|regex:/^[a-f0-9]{24}$/i" });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }
}
