#!/bin/bash
set -e
pnpm install --frozen-lockfile

# Pre-apply schema changes that would cause drizzle-kit to prompt interactively.
# These are idempotent — safe to run on every merge.
node - <<'JS'
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const SQL = [
  "ALTER TABLE village_sync_log ADD COLUMN IF NOT EXISTS skipped_bad_data integer NOT NULL DEFAULT 0",
  `CREATE TABLE IF NOT EXISTS chamber_sync_log (
    id serial PRIMARY KEY,
    synced_at timestamptz NOT NULL DEFAULT now(),
    success boolean NOT NULL,
    inserted integer NOT NULL DEFAULT 0,
    updated integer NOT NULL DEFAULT 0,
    skipped integer NOT NULL DEFAULT 0,
    error text
  )`,
  `CREATE TABLE IF NOT EXISTS athletics_sync_log (
    id serial PRIMARY KEY,
    synced_at timestamptz NOT NULL DEFAULT now(),
    success boolean NOT NULL,
    upcoming_inserted integer NOT NULL DEFAULT 0,
    upcoming_updated integer NOT NULL DEFAULT 0,
    completed_inserted integer NOT NULL DEFAULT 0,
    completed_updated integer NOT NULL DEFAULT 0,
    news_inserted integer NOT NULL DEFAULT 0,
    error text
  )`,
  `DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'news_source_id_unique') THEN
      ALTER TABLE news ADD CONSTRAINT news_source_id_unique UNIQUE (source_id);
    END IF;
  END $$`,
];
(async () => {
  const client = await pool.connect();
  try {
    for (const sql of SQL) {
      try { await client.query(sql); } catch(e) { /* already applied */ }
    }
    console.log('[pre-migrate] Schema pre-migration complete');
  } finally {
    client.release();
    await pool.end();
  }
})();
JS

pnpm --filter db push-force
