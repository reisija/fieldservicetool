# demo-app: Mini franchise ops (seed)

Hand-made seed. Infrastructure only: no features. Everything else is grown by the AI factory.

- `src/db.ts`: PGlite open, migration runner, `withTenant` (runs as non-superuser `app` role so RLS applies).
- `src/server.ts`: `node:http` server, tiny router, `GET /health`. Tenant comes from `x-tenant-id` (placeholder for auth).
- `migrations/`: ordered SQL, tracked in `schema_migrations`.
- `scripts/check.ts`: the gate (tests, parity, tenancy, lint). Parity prints typed mismatches only.
- `legacy/`: the parity oracle. **Agents may never read or edit it (P9).**

Run: `npm start` (PORT, default 4500), `npm test`, `npm run check`. Requires Node 23.6+ and `@electric-sql/pglite` resolvable from the repo root.
