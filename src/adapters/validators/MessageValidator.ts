import validator from "@infra/validatorjs/validator";

export class MessageValidator {
    static validateSend(data: any): Error | null {
        try {
            validator.validate(data, {
                chat_id: "required|string|regex:/^[a-f0-9]{24}$/i",
                text: "required|string|max:2000",
                reply_to: "string|regex:/^[a-f0-9]{24}$/i",
            });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validateList(data: any): Error | null {
        try {
            validator.validate(data, {
                chatId: "required|string|regex:/^[a-f0-9]{24}$/i",
                search: "string|min:1|max:200",
                pinned: "string|in:true,false",
                page: "integer|min:1",
                limit: "integer|min:1|max:100",
            });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validateEdit(data: any): Error | null {
        try {
            validator.validate(data, { text: "required|string|max:2000" });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validateDelete(data: any): Error | null {
        try {
            validator.validate(data, { for_everyone: "boolean" });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validateReaction(data: any): Error | null {
        try {
            validator.validate(data, { emoji: "required|string|min:1|max:16" });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validatePin(data: any): Error | null {
        try {
            validator.validate(data, { pinned: "boolean" });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validateMessageId(data: any): Error | null {
        try {
            validator.validate(data, { id: "required|string|regex:/^[a-f0-9]{24}$/i" });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validateChatId(data: any): Error | null {
        try {
            validator.validate(data, { chatId: "required|string|regex:/^[a-f0-9]{24}$/i" });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }
}
