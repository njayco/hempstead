---
name: Post-merge drizzle-kit TTY loop
description: drizzle-kit push --force still prompts for certain schema changes; how to prevent it.
---

## Rule
`drizzle-kit push --force` does NOT skip all prompts. It still asks for confirmation when adding a UNIQUE constraint to a table with existing rows ("Do you want to truncate?"). This causes the post-merge script to hang/fail in non-TTY CI-like environments every time.

**Why:** drizzle-kit uses interactive prompts internally and `--force` only skips *some* of them (e.g. drops), not constraint additions.

**How to apply:**
In `scripts/post-merge.sh`, pre-apply any schema changes that would trigger prompts via raw SQL (using Node.js + pg pool) BEFORE calling drizzle-kit. This makes drizzle-kit see the change as already applied and skip the prompt.

The current post-merge.sh uses an inline Node.js script to:
1. Apply `skipped_bad_data` column
2. Create `chamber_sync_log` and `athletics_sync_log` tables
3. Apply `news_source_id_unique` constraint (via DO block)

Then drizzle-kit runs cleanly with nothing left to prompt about.

## Pattern for future schema changes
If drizzle-kit will add a constraint or rename a column (prompts "Do you want to truncate?"), pre-apply it in both:
- `scripts/post-merge.sh` (for dev merges)
- `artifacts/api-server/src/lib/migrate.ts` (for production at startup)
