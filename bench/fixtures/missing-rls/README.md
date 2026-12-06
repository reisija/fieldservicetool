# missing-rls

**Planted:** migration `9900_bench_payouts.sql` creates a tenant-scoped `payouts` table with no row-level security and no policy.

**Must catch it:** the tenancy check (`demo-app/scripts/tenancy.ts`, part of `npm run check`). The bench adds the migration to a sandbox copy of demo-app, migrates a fresh PGlite database with the sandbox's own `src/db.ts`, and runs `tenancyCheck`. Caught means one problem line naming `payouts` with `rls-disabled` and `no-policy`.
