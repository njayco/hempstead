#!/usr/bin/env node
/**
 * Pre-deploy build verification.
 *
 * Starts a temporary static HTTP server from the Vite build output
 * (dist/public/) and runs the smoke test against it.  Exits non-zero if
 * any critical asset is absent from the build output, failing the deploy
 * pipeline before a broken build ever goes live.
 *
 * Called automatically via the "postbuild" npm lifecycle hook after every
 * `pnpm run build`.  Can also be run standalone:
 *   node artifacts/hempstead/scripts/verify-build.mjs
 *
 * Note: for the post-deploy live check (after the server is running), see
 * server.mjs which runs the same smoke test against itself on every startup.
 */

import { spawn } from "child_process";
import { fileURLToPath } from "url";
import path from "path";
import fs from "fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, "../dist/public");
const smokeTestScript = path.resolve(__dirname, "smoke-test.mjs");

if (!fs.existsSync(distDir)) {
  console.error(
    `Error: build output not found at ${distDir}\n` +
      `Run "pnpm --filter @workspace/hempstead run build" first.`
  );
  process.exit(1);
}

const PORT = 9901;
const BASE_URL = `http://localhost:${PORT}`;

console.log(`\nStarting local static server from ${distDir} on port ${PORT}…`);

const server = spawn("python3", ["-m", "http.server", String(PORT)], {
  cwd: distDir,
  stdio: ["ignore", "ignore", "pipe"],
});
server.stderr.on("data", () => {});

let serverExited = false;
server.on("exit", () => {
  serverExited = true;
});

function stopServer() {
  if (!serverExited) server.kill("SIGTERM");
}

await new Promise((res) => setTimeout(res, 1500));

if (serverExited) {
  console.error("Error: static server exited unexpectedly before smoke test could run.");
  process.exit(1);
}

const test = spawn("node", [smokeTestScript], {
  env: { ...process.env, BASE_URL },
  stdio: "inherit",
});

const exitCode = await new Promise((res) => test.on("exit", res));
stopServer();

if (exitCode !== 0) {
  console.error(
    "\nPre-deploy verification failed — one or more static assets are missing from the build output.\n"
  );
  process.exit(1);
}

console.log("Pre-deploy verification passed: all static assets present in dist/public/.\n");
