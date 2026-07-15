import validator from "@infra/validatorjs/validator";

export class TransactionValidator {
    static validateList(data: any): Error | null {
        try {
            validator.validate(data, {
                direction: "string|in:sent,received",
                token: "string|in:SOL,USDC,USDT",
                page: "integer|min:1",
                limit: "integer|min:1|max:50",
            });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validateSignature(data: any): Error | null {
        try {
            validator.validate(data, {
                signature: "required|string|regex:/^[1-9A-HJ-NP-Za-km-z]{60,120}$/",
            });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }
}
