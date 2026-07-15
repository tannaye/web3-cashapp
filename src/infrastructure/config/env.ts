import dotenv from "dotenv";
const env = dotenv.config({ path: `./.env` });

process.env.NODE_ENV = process.env.NODE_ENV || "dev";

if (env.error && !process.env.NODE_ENV.toLowerCase().includes("prod")) {
    dotenv.config({ path: `./.env.${process.env.NODE_ENV.toLowerCase()}` });
}

export const parsePemKey = (key: string) => {
    return key.split("\\n").join("\n");
};

export const port = parseInt(process.env.PORT as string, 10) || 3000;
export const jwtSecret = parsePemKey(process.env.JWT_SECRET as string);
export const encryptionKey = process.env.ENCRYPTION_KEY as string;
export const appBaseUrl = process.env.APP_BASE_URL as string;
export const appName = process.env.APP_NAME || "Solana Cash App";
export const mongodbURI = process.env.MONGO_URI as string;
export const redisURI = process.env.REDIS_URI as string;

// Solana
export const solanaRpcUrl = process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com";
export const solanaCluster = process.env.SOLANA_CLUSTER || "devnet";
export const solanaExplorerUrl = process.env.SOLANA_EXPLORER_URL || "https://explorer.solana.com";

// SPL token mints (defaults are mainnet-beta; override per cluster)
export const usdcMint = process.env.USDC_MINT || "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const usdtMint = process.env.USDT_MINT || "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB";

// Payments
export const paymentRequestTtlMinutes = parseInt(process.env.PAYMENT_REQUEST_TTL_MINUTES as string, 10) || 60 * 24;
export const paymentTxMaxAgeMinutes = parseInt(process.env.PAYMENT_TX_MAX_AGE_MINUTES as string, 10) || 60;
export const paymentExpirySweepSeconds = parseInt(process.env.PAYMENT_EXPIRY_SWEEP_SECONDS as string, 10) || 60;

// Auth token lifetimes (minutes)
export const challengeTtlMinutes = parseInt(process.env.CHALLENGE_TTL_MINUTES as string, 10) || 5;
export const apiTokenTtlMinutes = parseInt(process.env.API_TOKEN_TTL_MINUTES as string, 10) || 60 * 24;
export const refreshTokenTtlMinutes = parseInt(process.env.REFRESH_TOKEN_TTL_MINUTES as string, 10) || 60 * 24 * 30;

export default {
    port,
    jwtSecret,
    encryptionKey,
    appBaseUrl,
    appName,
    mongodbURI,
    redisURI,
    solanaRpcUrl,
    solanaCluster,
    solanaExplorerUrl,
    usdcMint,
    usdtMint,
    paymentRequestTtlMinutes,
    paymentTxMaxAgeMinutes,
    paymentExpirySweepSeconds,
    challengeTtlMinutes,
    apiTokenTtlMinutes,
    refreshTokenTtlMinutes,
};
