# demo-app: Mini franchise ops (seed)

Hand-made seed. Infrastructure only: no features. Everything else is grown by the AI factory.

- `src/db.ts`: PGlite open, migration runner, `withTenant` (runs as non-superuser `app` role so RLS applies).
- `src/server.ts`: `node:http` server, tiny router, `GET /health`. Tenant comes from `x-tenant-id` (placeholder for auth).
- `migrations/`: ordered SQL, tracked in `schema_migrations`.
- `scripts/seed.ts`: creates one portfolio as the superuser and prints its id. The only way to create a portfolio (no HTTP path).
- `scripts/check.ts`: the gate (tests, parity, tenancy, lint). Parity prints typed mismatches only.
- `legacy/`: the parity oracle. **Agents may never read or edit it (P9).**

Run: `npm start` (PORT, default 4500), `npm test`, `npm run check`. Requires Node 23.6+ and `@electric-sql/pglite` resolvable from the repo root.

Setup (required): run `DATA_DIR=<dir> node scripts/seed.ts` once against the same `DATA_DIR` as `npm start`. It migrates, creates a portfolio and prints its id; use that id as `x-tenant-id`. Until it runs there are no portfolios, so every `POST /franchisors` returns 404.
