import validator from "@infra/validatorjs/validator";

export class NotificationValidator {
    static validateList(data: any): Error | null {
        try {
            validator.validate(data, {
                unread: "string|in:true,false",
                page: "integer|min:1",
                limit: "integer|min:1|max:50",
            });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validateMarkRead(data: any): Error | null {
        try {
            validator.validate(data, {
                ids: "array",
                "ids.*": "string|regex:/^[a-f0-9]{24}$/i",
            });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }
}
