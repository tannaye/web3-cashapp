# Express Clean API Boilerplate

Production-ready Express + TypeScript REST API following **Clean Architecture** principles. Drop-in foundation for any new backend project.

---

## Tech Stack

| Concern | Library |
|---|---|
| Runtime | Node.js 20 |
| Framework | Express 5 |
| Language | TypeScript 5 |
| Database | MongoDB (Mongoose 8) |
| Cache / sessions | Redis 7 |
| Auth | JWT (HS256) + encrypted payload |
| Password hashing | bcrypt (10 rounds) |
| Encryption at rest | AES-256-GCM |
| Validation | ValidatorJS |
| Logging | Winston |
| DI | Custom lightweight container |

---

## Project Structure

```
src/
├── domain/                        # Enterprise business rules (no dependencies)
│   ├── entities/                  # Plain TypeScript interfaces
│   │   ├── User.ts
│   │   └── Example.ts
│   ├── errors/                    # Typed HTTP errors
│   │   ├── BadRequestError.ts
│   │   ├── NotFoundError.ts
│   │   ├── UnAuthorizedError.ts
│   │   └── ForbiddenError.ts
│   ├── interfaces/
│   │   ├── cache/TokenCacheInterface.ts
│   │   ├── cryptography/          # Hash / JWT / Crypt contracts
│   │   ├── repositories/          # Repository contracts
│   │   └── services/EmailServiceInterface.ts
│   └── types/Common.ts            # Logger, PaginatedResult, RepoOptions
│
├── use-cases/                     # Application business rules
│   ├── auth/                      # Login, Logout, Authenticate, ResetPassword, SendResetPasswordLink, CreateToken, VerifyToken
│   └── example/                   # CreateExample, FetchExample, FetchExamples, EditExample, DeleteExample
│
├── adapters/                      # Interface adapters
│   ├── cache/TokenCache.ts
│   ├── controllers/
│   │   ├── interfaces/            # HttpRequest, HttpResponse
│   │   ├── helpers/               # http.ts (ok/created/badRequest/…), utils.ts
│   │   ├── AuthController.ts
│   │   └── ExampleController.ts
│   ├── repositories/
│   │   ├── BaseRepo.ts            # Generic CRUD + paginate
│   │   ├── Utils.ts               # parseQuery, lookup, searchPipeline
│   │   ├── UserRepo.ts
│   │   └── ExampleRepo.ts
│   └── validators/
│       ├── AuthValidator.ts
│       └── ExampleValidator.ts
│
├── infrastructure/                # Frameworks & drivers (outermost layer)
│   ├── config/env.ts
│   ├── cryptography/              # BcryptAdapter, CryptAdapter (AES-256-GCM), JWTAdapter
│   ├── mongodb/
│   │   ├── db-connection.ts       # Singleton with retry/backoff
│   │   └── models/                # User.ts, Example.ts
│   ├── redis/client.ts            # Singleton with retry/backoff
│   ├── validatorjs/validator.ts
│   └── winston/winston.ts
│
└── main/                          # Composition root — wires everything together
    ├── adapters/
    │   ├── express-route-adapter.ts
    │   └── express-middleware-adapter.ts
    ├── config/
    │   ├── container.ts           # DI container setup
    │   └── custom-modules.d.ts    # Express req.user type augmentation
    ├── middlewares/auth-middleware.ts
    ├── routes/
    │   ├── auth-routes.ts
    │   └── example-routes.ts
    ├── app.ts                     # Express App class
    └── server.ts                  # Entry point
```

---

## Quick Start

```bash
# 1. Clone and install
cp .env.example .env    # fill in your values
npm install

# 2. Run with Docker (mongo + redis included)
docker-compose up

# 3. Or run locally (requires mongo + redis running)
npm run build
npm run dev             # watches dist/
```

### Available endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | /health | — | Health check |
| POST | /api/auth/login | — | Login → access + refresh tokens |
| POST | /api/auth/password/reset | — | Reset password with token |
| POST | /api/auth/password/reset/link | — | Send reset-password email |
| GET | /api/auth/logout | Bearer | Revoke token |
| GET | /api/example | — | List examples (paginated) |
| GET | /api/example/:id | — | Get single example |
| POST | /api/example | Bearer | Create example |
| PUT | /api/example/:id | Bearer | Edit example |
| DELETE | /api/example/:id | Bearer | Soft-delete example |

---

## Clean Architecture Layers

```
domain  ←  use-cases  ←  adapters  ←  infrastructure
                                  ←  main (composition root)
```

Dependency arrows point **inward only**. `domain` knows nothing about Express, Mongoose, or Redis.

### Adding a new module

1. **Entity** — `src/domain/entities/YourEntity.ts`
2. **Repository interface** — `src/domain/interfaces/repositories/YourRepoInterface.ts`
3. **Use cases** — `src/use-cases/your-module/*.ts` (one file per use case)
4. **Mongoose model** — `src/infrastructure/mongodb/models/YourEntity.ts`
5. **Repository impl** — `src/adapters/repositories/YourRepo.ts` (extend `BaseRepo`)
6. **Validator** — `src/adapters/validators/YourValidator.ts`
7. **Controller** — `src/adapters/controllers/YourController.ts`
8. **Routes** — `src/main/routes/your-routes.ts`
9. **Wire up** — register repo, use cases, and controller in `src/main/config/container.ts`
10. **Mount** — add `apiRouter.use("/your-path", yourRoutes(...))` in `src/main/app.ts`

---

## Key Patterns

### DI Container

```ts
// Register
container.register("MyRepo", () => new MyRepo(container.resolve("Logger")));

// Resolve (lazy singleton)
const repo = container.resolve<MyRepoInterface>("MyRepo");
```

### BaseRepo

```ts
class MyRepo extends BaseRepo<MyDocument> implements MyRepoInterface {
    constructor(logger: Logger) {
        super(MyModel, logger);
    }
}

// Available out of the box:
// find, findOne, findById, paginate, create, findOneAndUpdate, deleteOne
```

### parseQuery

Converts raw query params into a safe Mongoose filter:

```ts
// "id-company"  → converts company string to ObjectId
// "r-created_at" → converts "start,end" to { $gte, $lte }
// Appends deleted: false automatically
parseQuery({ status: "active" }, "id-company,r-created_at");
```

### Error handling

Throw typed errors in use cases; `handleError` in `http.ts` maps them to HTTP codes:

```ts
throw new NotFoundError("Item not found");      // → 404
throw new UnAuthorizedError("Invalid token");   // → 401
throw new ForbiddenError("Access denied");      // → 403
throw new BadRequestError("Validation failed"); // → 400
```

### Auth flow

```
POST /api/auth/login
  → Login use case: verify credentials → create JWT + store in TokenCache
  → Response: { access_token, refresh_token, expires_in }

Subsequent requests:
  Authorization: Bearer <access_token>
  → Authenticate use case: verify JWT signature → decode payload → attach req.user
```

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | HTTP port (default 3000) |
| `MONGO_URI` | Yes | MongoDB connection string |
| `REDIS_URI` | Yes | Redis connection string |
| `JWT_SECRET` | Yes | JWT signing secret |
| `ENCRYPTION_KEY` | Yes | AES-256-GCM key (exactly 32 chars) |
| `RESET_PASSWORD_URL` | No | Frontend reset-password URL |
| `SMTP_HOST` | No | SMTP server host |
| `SMTP_PORT` | No | SMTP port (default 587) |
| `SMTP_USER` | No | SMTP username |
| `SMTP_PASS` | No | SMTP password |
| `SMTP_FROM` | No | From address for emails |

---

## Architecture Decisions

### Why a custom DI container instead of InversifyJS?

The container is ~30 lines and does exactly what's needed: lazy singleton resolution by string token. No decorators, no reflect-metadata, no class-transformer. Adding InversifyJS would add complexity without benefit at this scale.

### Why soft deletes?

All entities have a `deleted: boolean` field. `parseQuery` adds `deleted: false` to every query automatically. This gives you a complete audit trail and lets you recover accidental deletions.

### Why `deleted: { $ne: true }` in aggregations?

MongoDB aggregation pipelines don't apply Mongoose virtuals or schema defaults. Use `$ne: true` (matches missing/null/false) rather than strict `false` (only matches explicit false) when documents may have been created without the field.

### Why fire-and-forget for side-effects (emails, audit logs)?

Blocking the HTTP response on email delivery couples user latency to SMTP reliability. Side-effects that don't affect the response are triggered with `.catch(err => logger.error(...))` and run in background.

---

## Suggested Improvements

1. **Rate limiting** — add `express-rate-limit` on auth routes
2. **Request ID tracing** — inject `x-request-id` header into the logger context per request
3. **OpenAPI / Swagger** — generate from controller method JSDoc or a separate schema file
4. **Unit tests** — use-cases are pure functions; jest + mock repositories covers them cheaply
5. **Integration tests** — spin up a real Mongo/Redis in CI via `testcontainers`
6. **Refresh token rotation** — implement token rotation in `TokenCache` on each refresh
7. **Email adapter** — replace the noop `Email` registration in `container.ts` with a real `NodemailerAdapter`
8. **Helmet** — add `helmet()` middleware to harden HTTP headers
9. **Zod** — replace ValidatorJS with Zod for schema-first validation + TypeScript inference
10. **Structured logging** — add `req.id` correlation to every log line for distributed tracing
