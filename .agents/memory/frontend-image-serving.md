---
name: Frontend image serving
description: How DB-stored image URLs must be resolved under path-based routing.
---

# Frontend image serving

The frontend renders `imageUrl` values stored in the DB directly into `<img src>`.
Seed/static assets live in `artifacts/hempstead/public/seed/` and are stored as relative
paths (e.g. `seed/biz-diner.png`). Because the app is served under a path-based prefix
(not the domain root), a relative or root-relative URL resolves to the wrong place.

Use the `mediaUrl()` helper in `artifacts/hempstead/src/lib/utils.ts`: it prepends
`import.meta.env.BASE_URL` to relative paths and passes `http(s)://` and `data:` URLs
through untouched. Apply it at every DB-image render site (but NOT to external avatar
URLs like Clerk, which are already absolute).

**Why:** Without BASE_URL prefixing, seeded images 404 in both dev and prod.
**How to apply:** Wrap any DB-sourced `imageUrl` in `mediaUrl()` when building `src`.
