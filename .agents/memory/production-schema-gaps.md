---
name: Production schema & seed gaps
description: Why production DB is missing tables/columns after a publish, and how to fix it reliably.
---

## Rule
Never rely on drizzle-kit push to keep production schema in sync after initial publish. Any column or table added post-launch must be applied via `artifacts/api-server/src/lib/migrate.ts` — a startup migration runner that runs idempotent SQL on every API server boot.

**Why:** Replit's publish flow does NOT re-run drizzle-kit on an existing production DB. The production `executeSql` tool is read-only (SELECT only). The only write path to production schema is code that runs inside the production container at runtime.

**How to apply:**
1. Add an entry to the `MIGRATIONS` array in `migrate.ts` (idempotent SQL: `IF NOT EXISTS`, `DO $$ BEGIN...END $$`, etc.).
2. Restart the API server in dev to verify the migration runs without errors.
3. Publish — the migration runs automatically on production startup.

## Known gaps fixed (for reference)
- `village_sync_log.skipped_bad_data` column — was missing in production
- `chamber_sync_log` table — was missing entirely in production
- `athletics_sync_log` table — was missing entirely in production
- `news_source_id_unique` unique constraint — drizzle-kit kept prompting; pre-applied via DO block
- `sports` table seed data — empty in production; seeded via migration (insert if table empty)
