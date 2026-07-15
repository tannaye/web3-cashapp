/**
 * Small builders for the OpenAPI document. Every response is wrapped in the
 * app's envelope (`{ code, error, message?, data? }`) so the docs match what
 * the API actually returns.
 */

export const ref = (name: string): Record<string, any> => ({ $ref: `#/components/schemas/${name}` });

export const objectId: Record<string, any> = {
    type: "string",
    pattern: "^[a-f0-9]{24}$",
    example: "665f1c2ab79e2d0012345678",
};

export const envelope = (data: Record<string, any>, code = 200): Record<string, any> => ({
    type: "object",
    properties: {
        code: { type: "integer", example: code },
        error: { type: "boolean", example: false },
        message: { type: "string" },
        data,
    },
});

const jsonResponse = (description: string, schema: Record<string, any>): Record<string, any> => ({
    description,
    content: { "application/json": { schema } },
});

export const ok = (schema: Record<string, any>, description = "Success"): Record<string, any> =>
    jsonResponse(description, envelope(schema, 200));

export const createdResponse = (schema: Record<string, any>, description = "Created"): Record<string, any> =>
    jsonResponse(description, envelope(schema, 201));

export const noContentResponse: Record<string, any> = { description: "No Content" };

export const errorResponse = (code: number, description: string): Record<string, any> =>
    jsonResponse(description, {
        type: "object",
        properties: {
            code: { type: "integer", example: code },
            error: { type: "boolean", example: true },
            message: { type: "string", example: description },
        },
    });

export const badRequest = errorResponse(400, "Validation or business-rule error");
export const unauthorized = errorResponse(401, "Missing or invalid credentials");
export const forbidden = errorResponse(403, "Not allowed to perform this action");
export const notFound = errorResponse(404, "Resource not found");
export const conflict = errorResponse(409, "Conflicting state");

export const paginated = (item: Record<string, any>): Record<string, any> => ({
    type: "object",
    properties: {
        data: { type: "array", items: item },
        total: { type: "integer", example: 42 },
        page: { type: "integer", example: 1 },
        limit: { type: "integer", example: 20 },
        total_pages: { type: "integer", example: 3 },
        paging_counter: { type: "integer", example: 0 },
        has_prev_page: { type: "boolean", example: false },
        has_next_page: { type: "boolean", example: true },
        prev_page: { type: "integer", example: 0 },
        next_page: { type: "integer", example: 2 },
    },
});

export const bodyJson = (schema: Record<string, any>, example?: Record<string, any>): Record<string, any> => ({
    required: true,
    content: { "application/json": { schema, ...(example ? { example } : {}) } },
});

export const pathParam = (
    name: string,
    description: string,
    schema: Record<string, any> = objectId,
): Record<string, any> => ({ name, in: "path", required: true, description, schema });

export const queryParam = (name: string, description: string, schema: Record<string, any>): Record<string, any> => ({
    name,
    in: "query",
    required: false,
    description,
    schema,
});

export const pageParams: Record<string, any>[] = [
    queryParam("page", "Page number (1-based)", { type: "integer", minimum: 1, default: 1 }),
    queryParam("limit", "Items per page", { type: "integer", minimum: 1, maximum: 50, default: 20 }),
];

/** Auth endpoints that don't require credentials. */
export const noAuth: Record<string, any>[] = [];
