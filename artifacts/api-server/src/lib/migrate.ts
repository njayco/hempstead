import { pool } from "@workspace/db";
import { logger } from "./logger";

const MIGRATIONS: Array<{ name: string; sql: string }> = [
  {
    name: "add_village_sync_log_skipped_bad_data",
    sql: `ALTER TABLE village_sync_log ADD COLUMN IF NOT EXISTS skipped_bad_data integer NOT NULL DEFAULT 0;`,
  },
  {
    name: "create_chamber_sync_log",
    sql: `CREATE TABLE IF NOT EXISTS chamber_sync_log (
      id serial PRIMARY KEY,
      synced_at timestamptz NOT NULL DEFAULT now(),
      success boolean NOT NULL,
      inserted integer NOT NULL DEFAULT 0,
      updated integer NOT NULL DEFAULT 0,
      skipped integer NOT NULL DEFAULT 0,
      error text
    );`,
  },
  {
    name: "create_athletics_sync_log",
    sql: `CREATE TABLE IF NOT EXISTS athletics_sync_log (
      id serial PRIMARY KEY,
      synced_at timestamptz NOT NULL DEFAULT now(),
      success boolean NOT NULL,
      upcoming_inserted integer NOT NULL DEFAULT 0,
      upcoming_updated integer NOT NULL DEFAULT 0,
      completed_inserted integer NOT NULL DEFAULT 0,
      completed_updated integer NOT NULL DEFAULT 0,
      news_inserted integer NOT NULL DEFAULT 0,
      error text
    );`,
  },
  {
    name: "add_news_source_id_unique",
    sql: `DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'news_source_id_unique') THEN
        ALTER TABLE news ADD CONSTRAINT news_source_id_unique UNIQUE (source_id);
      END IF;
    END $$;`,
  },
  {
    name: "seed_sports_if_empty",
    sql: `INSERT INTO sports (sport, league, home_team, away_team, home_score, away_score, location, date, status)
    SELECT * FROM (VALUES
      ('Track & Field'::text, 'Nassau County HS'::text, 'Hempstead Tigers'::text, 'County Invitational'::text, NULL::integer, NULL::integer, 'Mitchel Athletic Complex'::text, '2026-07-06 09:00:00+00'::timestamptz, 'scheduled'::text),
      ('Soccer',              'Youth Rec League',        'Hempstead United U10',  'Hempstead United U10 Gold', NULL, NULL, 'Kennedy Memorial Park, Field 2',  '2026-07-04 10:00:00+00', 'scheduled'),
      ('Baseball',            'Nassau County HS',        'Hempstead Tigers',      'Roosevelt Rough Riders',    NULL, NULL, 'Kennedy Memorial Park, Diamond 2','2026-07-02 16:00:00+00', 'scheduled'),
      ('Basketball',          'Nassau County HS',        'Hempstead Tigers',      'Westbury Green Wave',       NULL, NULL, 'Westbury HS Gym',                 '2026-06-30 18:00:00+00', 'scheduled'),
      ('Soccer',              'Youth Rec League',        'Hempstead United U12',  'Garden City Strikers U12',  2,    2,    'Kennedy Memorial Park, Field 1',  '2026-06-25 17:00:00+00', 'final'),
      ('Football',            'Nassau County HS',        'Hempstead Tigers',      'Uniondale Knights',         28,   21,   'Hempstead HS Field',              '2026-06-23 19:00:00+00', 'final'),
      ('Basketball',          'Nassau County HS',        'Hempstead Tigers',      'Freeport Red Devils',       64,   58,   'Hempstead HS Gym',                '2026-06-18 18:30:00+00', 'final')
    ) AS v(sport, league, home_team, away_team, home_score, away_score, location, date, status)
    WHERE NOT EXISTS (SELECT 1 FROM sports LIMIT 1);`,
  },
];

export async function runStartupMigrations(): Promise<void> {
  const client = await pool.connect();
  try {
    for (const migration of MIGRATIONS) {
      try {
        await client.query(migration.sql);
        logger.debug({ migration: migration.name }, "Migration applied");
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        logger.warn({ migration: migration.name, err: msg }, "Migration skipped or failed");
      }
    }
  } finally {
    client.release();
  }
}
