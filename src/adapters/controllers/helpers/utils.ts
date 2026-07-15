import { uid } from "rand-token";

// Generates a random token string, optionally with a prefix.
// Lives here in adapters/helpers — use cases that need token generation
// should call this via a domain utility or have it injected, not import directly.
export const generateToken = (length: number, prefix?: string): string => {
    const token = uid(length);
    return prefix ? `${prefix}${token}` : token;
};
