import crypto from "crypto";
import { Crypt } from "@domain/interfaces/cryptography/Crypt";
import env from "@infra/config/env";

export class CryptAdapter implements Crypt {
    private static instance: Crypt;

    constructor(private readonly secret: string) {}

    static getInstance(): Crypt {
        if (!CryptAdapter.instance) {
            CryptAdapter.instance = new CryptAdapter(env.encryptionKey);
        }
        return CryptAdapter.instance;
    }

    encrypt(str: string): string {
        const key = Buffer.from(this.secret, "hex");
        const plainText = Buffer.from(str, "utf8");
        const nonce = crypto.randomBytes(12);
        const cipher = crypto.createCipheriv("aes-256-gcm", key, nonce);
        const cipherText = Buffer.concat([cipher.update(plainText), cipher.final()]);
        const tag = cipher.getAuthTag();
        return Buffer.concat([nonce, cipherText, tag]).toString("hex");
    }

    decrypt(str: string): string {
        const key = Buffer.from(this.secret, "hex");
        const enc = Buffer.from(str, "hex");
        const nonce = enc.subarray(0, 12);
        const cipherText = enc.subarray(12, enc.length - 16);
        const decipher = crypto.createDecipheriv("aes-256-gcm", key, nonce);
        decipher.setAuthTag(enc.subarray(enc.length - 16));
        let decryptedString = decipher.update(cipherText).toString();
        decryptedString += decipher.final("utf8");
        return decryptedString;
    }
}
