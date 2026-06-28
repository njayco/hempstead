---
name: Workspace build & run quirks
description: Non-obvious build/run behavior of the pnpm monorepo's db package and api-server dev workflow.
---

# Workspace build & run quirks

- The `@workspace/db` package exports raw TypeScript from `./src/index.ts`. There is no
  runtime JS build output (only `.d.ts` type declarations). Consumers bundle it themselves.
- To run a standalone Node script that imports `@workspace/db` (e.g. a seed script),
  bundle it first with esbuild (see `artifacts/api-server/build-seed.mjs`), then run the
  bundled output. Running the `.ts` directly with plain node will fail.
- The api-server `dev` workflow builds **once** with no file watcher. Code/route changes
  are NOT picked up live — you must restart the workflow after editing api-server source.

**Why:** Cost hours of "my change isn't taking effect" confusion otherwise.
**How to apply:** After editing any api-server route/lib file, restart the
`artifacts/api-server: API Server` workflow before testing.
