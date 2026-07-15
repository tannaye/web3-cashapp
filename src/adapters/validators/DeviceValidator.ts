import validator from "@infra/validatorjs/validator";

export class DeviceValidator {
    static validateRegister(data: any): Error | null {
        try {
            validator.validate(data, {
                token: "required|string|min:10|max:512",
            });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validateRemove(data: any): Error | null {
        try {
            validator.validate(data, {
                id: "required|string|min:10|max:512",
            });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }
}
