/** @type {import("jest").Config} */
module.exports = {
    preset: "ts-jest",
    testEnvironment: "node",
    roots: ["<rootDir>/tests"],
    setupFiles: ["<rootDir>/tests/helpers/env.ts"],
    moduleNameMapper: {
        // rpc-websockets (via @solana/web3.js) pulls an ESM-only uuid@14 that
        // Jest's CJS runtime can't parse — map every uuid import to the CJS
        // uuid@8 at the root (API-compatible for the v4 calls involved).
        "^uuid$": "<rootDir>/node_modules/uuid/dist/index.js",
        "^@domain/(.*)$": "<rootDir>/src/domain/$1",
        "^@use-cases/(.*)$": "<rootDir>/src/use-cases/$1",
        "^@infra/(.*)$": "<rootDir>/src/infrastructure/$1",
        "^@adapters/(.*)$": "<rootDir>/src/adapters/$1",
        "^@main/(.*)$": "<rootDir>/src/main/$1",
        "^@/(.*)$": "<rootDir>/src/$1",
    },
    // Suites share the test Redis db and boot their own in-memory Mongo — run serially.
    maxWorkers: 1,
    testTimeout: 30000,
};
