## Purpose

Short, targeted guidance for AI coding assistants working on this repository.

## Quick Summary
- **Stack:** NestJS (v11), TypeScript, Prisma (Postgres), Jest, Docker
- **Project layout:** feature modules under `src/` (e.g. `transactions`, `categories`, `payment-methods`), a shared `prisma` module, and domain/use-case oriented folders inside features.

## Big-picture architecture
- **Application root:** `src/app.module.ts` imports feature modules (Transactions, Categories, PaymentMethods) and `PrismaModule`.
- **DB layer:** `prisma/schema.prisma` defines models and enums (TransactionType, TransactionStatus, AuthProvider). Migrations live in `prisma/migrations/`. Seed script is `prisma/seed.ts`.
- **Feature structure (example: transactions):**
  - `controllers/` — HTTP endpoints (Nest controllers)
  - `services/` — higher-level orchestration (Nest providers)
  - `use-cases/` — explicit business use-case implementations (preferred place for core domain logic)
  - `repositories/` — Prisma data access wrappers; use `PrismaService` to access the client
  - `dto/` — request/response DTOs validated with `class-validator`/`class-transformer`
  - `mappers/` — translation between DB shapes and API/domain shapes
  - `domain/` — pure-domain helpers (money, dates, installment calculus)

Why this matters: prefer adding logic to `use-cases` (not controllers) and keep DB queries in `repositories`. Use `mappers` when converting between persistence and API/domain models.

## Key files to reference
- `src/app.module.ts` — feature composition
- `src/prisma/prisma.module.ts`, `src/prisma/prisma.service.ts` — how Prisma client is provided/injected
- `prisma/schema.prisma` — canonical source of truth for DB models and enums
- `prisma/seed.ts` — seeds roles (ADMIN, USER, READ_ONLY)
- `prisma/migrations/` — existing SQL migrations (create new migrations via Prisma when changing schema)
- Example feature: `src/transactions/*` shows the recommended separation of concerns (see `use-cases/`, `repositories/`, `mappers/`, `dto/`).

## Developer workflows & commands
- Install: `npm install`
- Dev server (watch): `npm run start:dev` or `nest start --watch`
- Production build: `npm run build` then `npm run start:prod`
- Lint & format: `npm run lint`, `npm run format`
- Tests: `npm run test` (unit), `npm run test:e2e` (e2e), `npm run test:cov` (coverage)
- Prisma (DB):
  - Generate client: `npx prisma generate`
  - Run migrations (local dev): `npx prisma migrate dev`
  - Apply migrations (deploy): `npx prisma migrate deploy`
  - Seed DB: `npx prisma db seed` (uses `prisma/seed.ts`)
- Docker: development/production compose files in `docker/` (`docker/docker-compose.dev.yml`, `docker/docker-compose.prod.yml`).

## Project-specific conventions & gotchas
- Mixed language: code and messages sometimes use Portuguese (e.g., enums like `PENDENTE`, console output in `src/main.ts`). Preserve existing naming and enum values — changing them requires DB migrations and possible client updates.
- DTOs & validation: DTOs use `class-validator` / `class-transformer`; new DTO fields should include validation decorators.
- Business logic location: implement core rules inside `use-cases/` (not inside controller). Keep `repositories/` as thin Prisma wrappers.
- Prisma usage: access DB through the injectable `PrismaService` in `src/prisma/prisma.service.ts`. Do not instantiate `PrismaClient` directly across files.
- Enums & DB fields: enums in `prisma/schema.prisma` are authoritative. When updating enums, add a migration and consider backward compatibility.
- Auth patterns: project includes `@nestjs/jwt`, `passport-jwt`, Google OAuth and `argon2` for password hashing; refresh tokens are stored hashed (`RefreshToken` model). Search for auth-related code if modifying authentication flows.

## How to add a new transactional feature (example checklist)
1. If it requires DB changes, update `prisma/schema.prisma` and run `npx prisma migrate dev`.
2. Add repository methods in `src/<feature>/repositories/*` using `PrismaService`.
3. Implement domain logic in `src/<feature>/use-cases/*`.
4. Add DTOs in `src/<feature>/dto/*` with validation decorators.
5. Map DB → API using `src/<feature>/mappers/*`.
6. Expose via controller in `src/<feature>/controllers/*` and unit-test use-cases.

## Tests & CI notes
- Jest is configured in `package.json`. E2E tests use `test/jest-e2e.json` and `test/app.e2e-spec.ts`.
- When tests touch the DB, prefer using a test database and running migrations/seeds in the test setup.

## Language & style
- Keep existing naming (Portuguese enums and some file names) and maintain patterns shown under `src/transactions/`.
- Use `prettier` + `eslint` rules (`npm run format`, `npm run lint -- --fix`) before committing.

## If you're uncertain
- Read `src/prisma/prisma.service.ts` first to understand DB access.
- Inspect `prisma/schema.prisma` and `prisma/migrations/` before changing models.

## Feedback
If anything here is unclear or you want more examples (e.g., a sample PR that follows conventions), tell me which area to expand.
