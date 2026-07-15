// Loaded via jest setupFiles BEFORE any module import, so infra config
// (env.ts reads process.env at import time) sees test values.
process.env.NODE_ENV = "test";
process.env.APP_NAME = "Solana Cash App";
process.env.JWT_SECRET = "test-jwt-secret";
// AES-256-GCM key: 64 hex chars = 32 bytes (CryptAdapter parses it as hex).
process.env.ENCRYPTION_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
// Integration suites need a real Redis (CI provides a service container).
process.env.REDIS_URI = process.env.REDIS_URI || "redis://localhost:6379/15";
// Placeholder — tests connect mongoose to an in-memory server themselves.
process.env.MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/unused";
