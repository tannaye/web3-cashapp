import validator from "@infra/validatorjs/validator";

const SIGNATURE_REGEX = "regex:/^[1-9A-HJ-NP-Za-km-z]{60,120}$/";

export class PaymentValidator {
    static validateRequest(data: any): Error | null {
        try {
            validator.validate(data, {
                chat_id: "required|string|regex:/^[a-f0-9]{24}$/i",
                amount: "required|numeric",
                token: "required|string|in:SOL,USDC,USDT",
                note: "string|max:200",
            });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validateSend(data: any): Error | null {
        try {
            validator.validate(data, {
                chat_id: "required|string|regex:/^[a-f0-9]{24}$/i",
                signature: `required|string|${SIGNATURE_REGEX}`,
                amount: "required|numeric",
                token: "required|string|in:SOL,USDC,USDT",
                note: "string|max:200",
            });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validatePay(data: any): Error | null {
        try {
            validator.validate(data, {
                signature: `required|string|${SIGNATURE_REGEX}`,
            });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }

    static validatePaymentId(data: any): Error | null {
        try {
            validator.validate(data, { id: "required|string|regex:/^[a-f0-9]{24}$/i" });
        } catch (e) {
            return new Error((e as Error).message);
        }
        return null;
    }
}
