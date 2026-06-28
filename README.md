# Hempstead.co

A civic super-app for the Village of Hempstead, NY — built for the 60,000+ residents of Long Island's largest village. Aggregates local events, news, school info, sports, transit, weather, and business listings into one community platform.

**Live site:** [hempstead.co](https://hempstead.co)

---

## What's inside

| Section | What it shows |
|---|---|
| **Events** | Village of Hempstead RSS feed + Hempstead Public Library (LibCal) + HPS district calendar + HHS Athletics + NCC / Hofstra / Adelphi college calendars |
| **News** | Auto-synced from HHS Finalsite, ABGSMS Finalsite, Newsday Long Island RSS, News 12 Long Island RSS |
| **Schools** | Hempstead Public Schools directory + individual school pages |
| **Sports** | Hempstead High School athletics hub |
| **Train (LIRR)** | Full Hempstead Branch timetable with live countdowns, peak badges, and real-time MTA service alerts via GTFS-RT |
| **Weather** | Current conditions + hourly/daily forecast via Open-Meteo + NWS |
| **Businesses** | Hempstead Chamber of Commerce directory, auto-synced |
| **Groups / Jobs / Rewards** | Community boards, local job listings, loyalty rewards |

---

## Repo structure

```
hempstead/
├── artifacts/
│   ├── hempstead/        # React + Vite web app (hempstead.co)
│   ├── api-server/       # Express 5 REST API (port 5000)
│   └── mobile/           # Expo React Native app
├── lib/
│   ├── db/               # PostgreSQL schema + Drizzle ORM
│   ├── api-spec/         # OpenAPI 3.1 spec (source of truth)
│   ├── api-client-react/ # TanStack Query hooks (Orval-generated)
│   └── api-zod/          # Zod validators (Orval-generated)
└── scripts/
    ├── smoke-test.mjs    # HTTP asset health check (runs post-deploy)
    └── verify-build.mjs  # Pre-deploy build verification (postbuild hook)
```

---

## Stack

- **Monorepo:** pnpm workspaces, Node.js 24, TypeScript 5.9
- **Web:** React 19, Vite, TanStack Query, Tailwind CSS, shadcn/ui
- **Mobile:** Expo (React Native)
- **API:** Express 5, esbuild (CJS bundle)
- **Database:** PostgreSQL + Drizzle ORM + drizzle-zod
- **Auth:** Clerk
- **API contract:** OpenAPI 3.1 → Orval codegen (hooks + Zod)
- **Weather:** Open-Meteo + NWS
- **Transit:** MTA LIRR GTFS-RT protobuf feed (`gtfs-realtime-bindings`)

---

## Getting started

### Prerequisites

- Node.js 24+
- pnpm 9+
- PostgreSQL database

### Install

```bash
pnpm install
```

### Environment variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | Postgres connection string |
| `SESSION_SECRET` | Yes | Express session secret |
| `CLERK_SECRET_KEY` | Yes | Clerk backend secret key |
| `CLERK_PUBLISHABLE_KEY` | Yes | Clerk publishable key |
| `VITE_CLERK_PUBLISHABLE_KEY` | Yes | Clerk key for Vite frontend |
| `MTA_API_KEY` | Optional | Free key from [api.mta.info](https://api.mta.info) — enables real-time LIRR alerts |
| `VITE_SITE_URL` | Optional | Production URL (defaults to `https://hempstead.co`) — used for OG/social meta tags |

### Database setup

```bash
pnpm --filter @workspace/db run push
```

> **Note:** The `news_source_id_unique` constraint requires a non-TTY-compatible interactive prompt in drizzle-kit. If running in CI or a non-interactive shell, apply it manually:
> ```sql
> ALTER TABLE news ADD COLUMN IF NOT EXISTS source_id text;
> ALTER TABLE news ADD COLUMN IF NOT EXISTS source_url text;
> ALTER TABLE news ADD CONSTRAINT news_source_id_unique UNIQUE (source_id);
> ```

### Run locally

```bash
# API server (port 5000)
pnpm --filter @workspace/api-server run dev

# Web app
pnpm --filter @workspace/hempstead run dev

# Mobile (Expo)
pnpm --filter @workspace/mobile run start
```

---

## Development commands

```bash
# Full typecheck across all packages
pnpm run typecheck

# Build everything
pnpm run build

# Regenerate API hooks + Zod schemas from OpenAPI spec
pnpm --filter @workspace/api-spec run codegen

# Push DB schema changes (dev only)
pnpm --filter @workspace/db run push

# Run static asset smoke test (requires BASE_URL env var)
BASE_URL=http://localhost:3000 pnpm --filter @workspace/hempstead run smoke-test
```

---

## News sync

News articles are auto-synced on a scheduler in the API server. Sources:

- **HHS** — Hempstead High School (Finalsite scraper)
- **ABGSMS** — Abraham G. Stevens Middle School (Finalsite scraper)
- **Newsday** — Long Island RSS feed (90-day freshness filter)
- **News 12 Long Island** — Google News RSS proxy

Trigger a manual sync via the admin panel or:

```
POST /api/admin/news/sync
```

---

## Deployment

The web app deploys via Replit. Production uses `server.mjs` (a lightweight Node.js HTTP server) instead of a plain static file serve, so a smoke test runs automatically on every deployment start:

```
[smoke-test] logo.png ... 200 OK
[smoke-test] opengraph.jpg ... 200 OK
[smoke-test] All assets OK
```

A `postbuild` hook runs `verify-build.mjs` to catch missing assets before files ship.

---

## Architecture notes

- **API contract is the source of truth.** All endpoints are defined in `lib/api-spec/openapi.yaml`. Run codegen after any spec change — never edit generated files directly.
- **API server has no watch mode.** Restart the workflow after code changes in `artifacts/api-server/`.
- **`@workspace/db` ships only TypeScript source** — no compiled JS is committed. Build it (`pnpm --filter @workspace/db run build`) before `api-server` can import from it.
- **Image URLs from the DB are rendered directly.** Under Replit's path-based routing, prefix with `BASE_URL` using the `mediaUrl()` helper so assets resolve in both dev and prod.
- **Real-time LIRR alerts** are fetched from the MTA GTFS-RT protobuf feed, filtered to Hempstead Branch (route ID `"H"`), cached for 2 minutes with stale-cache fallback. Alerts degrade gracefully to an empty array when `MTA_API_KEY` is not set.
- **Social preview tags** are baked into `index.html` at build time via `%VITE_SITE_URL%` substitution (Vite env replacement). `og:image`, `og:url`, `og:site_name`, `twitter:card`, image dimensions, and alt text are all set.

---

## Contributing

PRs welcome. Please keep the OpenAPI spec updated alongside any API changes and run codegen before opening a PR.

---

## License

Private — all rights reserved.
