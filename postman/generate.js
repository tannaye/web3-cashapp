/**
 * Generates a Postman Collection v2.1 from the app's OpenAPI document.
 * Output: postman/solana-cashapp-api.postman_collection.json
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
process.chdir(ROOT);
process.env.JWT_SECRET = process.env.JWT_SECRET || "x";
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || "x";

require(path.join(ROOT, "node_modules/module-alias/register"));
const { openApiDocument } = require(path.join(ROOT, "dist/infrastructure/swagger/openapi"));

const METHODS = ["get", "post", "patch", "put", "delete"];

/** Builds an example body from an OpenAPI schema when no explicit example exists. */
const exampleFromSchema = schema => {
    if (!schema || !schema.properties) return {};
    const out = {};
    for (const [key, prop] of Object.entries(schema.properties)) {
        if (prop.example !== undefined) out[key] = prop.example;
        else if (prop.enum) out[key] = prop.enum[0];
        else if (prop.type === "string") out[key] = "";
        else if (prop.type === "number" || prop.type === "integer") out[key] = 0;
        else if (prop.type === "boolean") out[key] = false;
        else if (prop.type === "array") out[key] = [];
        else out[key] = {};
    }
    return out;
};

/** /payments/{id}/pay → path segments with postman variables (:id). */
const toPostmanPath = openApiPath =>
    openApiPath
        .split("/")
        .filter(Boolean)
        .map(seg => (seg.startsWith("{") ? `:${seg.slice(1, -1)}` : seg));

const authHeaders = [
    { key: "Authorization", value: "Bearer {{token}}", type: "text" },
    { key: "x-api-token", value: "{{api_token}}", type: "text" },
];

/** Auto-capture the token trio after sign-in / refresh. */
const tokenCaptureScript = {
    listen: "test",
    script: {
        type: "text/javascript",
        exec: [
            "const data = pm.response.json().data;",
            "if (data && data.token) {",
            '    pm.collectionVariables.set("token", data.token);',
            '    pm.collectionVariables.set("api_token", data.api_token);',
            '    pm.collectionVariables.set("refresh_token", data.refresh_token);',
            '    console.log("Saved token trio to collection variables");',
            "}",
        ],
    },
};

/** Capture the nonce + message from /auth/challenge for the verify step. */
const challengeCaptureScript = {
    listen: "test",
    script: {
        type: "text/javascript",
        exec: [
            "const data = pm.response.json().data;",
            "if (data && data.nonce) {",
            '    pm.collectionVariables.set("challenge_nonce", data.nonce);',
            '    pm.collectionVariables.set("challenge_message", data.message);',
            '    console.log("Saved challenge — sign `challenge_message` with your wallet, then run Verify");',
            "}",
        ],
    },
};

const folders = new Map();
const folderFor = tag => {
    if (!folders.has(tag)) folders.set(tag, { name: tag, item: [] });
    return folders.get(tag);
};

for (const [apiPath, ops] of Object.entries(openApiDocument.paths)) {
    for (const method of METHODS) {
        const op = ops[method];
        if (!op) continue;

        const isPublic = Array.isArray(op.security) && op.security.length === 0;
        const pathSegments = toPostmanPath(apiPath);

        const url = {
            raw: `{{baseUrl}}/${pathSegments.join("/")}`,
            host: ["{{baseUrl}}"],
            path: pathSegments,
        };

        const queryParams = (op.parameters || []).filter(p => p.in === "query");
        if (queryParams.length) {
            url.query = queryParams.map(p => ({
                key: p.name,
                value: p.schema?.default !== undefined ? String(p.schema.default) : "",
                description: p.description,
                disabled: true,
            }));
            url.raw += `?${queryParams.map(p => `${p.name}=`).join("&")}`;
        }

        const pathParams = (op.parameters || []).filter(p => p.in === "path");
        if (pathParams.length) {
            url.variable = pathParams.map(p => ({ key: p.name, value: "", description: p.description }));
        }

        const request = {
            method: method.toUpperCase(),
            header: isPublic ? [] : [...authHeaders],
            url,
            description: [op.summary, op.description].filter(Boolean).join("\n\n"),
        };

        const jsonBody = op.requestBody?.content?.["application/json"];
        if (jsonBody) {
            const example = jsonBody.example ?? exampleFromSchema(jsonBody.schema);
            request.header.push({ key: "Content-Type", value: "application/json", type: "text" });
            request.body = { mode: "raw", raw: JSON.stringify(example, null, 4) };
        }

        const item = { name: op.summary || `${method.toUpperCase()} ${apiPath}`, request, response: [] };

        // Wire the auth flow together with capture scripts + variable-driven bodies.
        if (apiPath === "/auth/challenge") item.event = [challengeCaptureScript];
        if (apiPath === "/auth/verify") {
            item.event = [tokenCaptureScript];
            request.body.raw = JSON.stringify(
                { wallet_address: "{{wallet_address}}", signature: "{{signature}}", nonce: "{{challenge_nonce}}" },
                null,
                4,
            );
        }
        if (apiPath === "/auth/refresh") {
            item.event = [tokenCaptureScript];
            request.body.raw = JSON.stringify({ refresh_token: "{{refresh_token}}" }, null, 4);
        }

        folderFor(op.tags?.[0] || "Other").item.push(item);
    }
}

const collection = {
    info: {
        name: openApiDocument.info.title,
        description:
            openApiDocument.info.description +
            "\n\n---\n\n## Getting started\n" +
            "1. Set `wallet_address` in the collection variables.\n" +
            "2. Run **Auth → Request a sign-in challenge** — the nonce + message are captured automatically.\n" +
            "3. Sign `challenge_message` with your wallet (ed25519, base58 output) and paste it into the `signature` variable.\n" +
            "4. Run **Auth → Verify a signed challenge and sign in** — the token trio is captured automatically; every authenticated request then just works.\n" +
            "5. Tokens expiring? Run **Auth → Rotate a refresh token**.",
        schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
    },
    item: [...folders.values()],
    variable: [
        { key: "baseUrl", value: "http://localhost:3000/api", type: "string" },
        { key: "wallet_address", value: "", type: "string" },
        { key: "signature", value: "", type: "string" },
        { key: "challenge_nonce", value: "", type: "string" },
        { key: "challenge_message", value: "", type: "string" },
        { key: "token", value: "", type: "string" },
        { key: "api_token", value: "", type: "string" },
        { key: "refresh_token", value: "", type: "string" },
    ],
};

const outDir = path.join(ROOT, "postman");
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, "solana-cashapp-api.postman_collection.json");
fs.writeFileSync(outFile, JSON.stringify(collection, null, 4) + "\n");

const requestCount = [...folders.values()].reduce((n, f) => n + f.item.length, 0);
console.log(`Wrote ${outFile}`);
console.log(`Folders: ${folders.size} | Requests: ${requestCount}`);
