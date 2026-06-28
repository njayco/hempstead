#!/usr/bin/env node
/**
 * Static-asset smoke test — verifies that critical assets return HTTP 200.
 *
 * BASE_URL must be set explicitly to the target origin.
 *
 * Usage (post-deploy manual check):
 *   BASE_URL=https://your-app.replit.app node artifacts/hempstead/scripts/smoke-test.mjs
 *
 * Usage (pre-deploy build verification):
 *   node artifacts/hempstead/scripts/verify-build.mjs
 *   (verify-build spins up a local server and calls this script automatically)
 *
 * The production server (server.mjs) also runs this check on every startup
 * so it executes automatically after every deploy.
 */

const ASSETS = [
  "/logo.png",
  "/favicon.svg",
  "/opengraph.jpg",
  "/hempstead-hero.jpg",
];

function resolveBaseUrl() {
  const raw = process.env.BASE_URL;
  if (!raw || raw.trim() === "") {
    console.error(
      "Error: BASE_URL environment variable is required.\n" +
        "  Example: BASE_URL=https://your-app.replit.app node artifacts/hempstead/scripts/smoke-test.mjs"
    );
    process.exit(1);
  }
  return raw.replace(/\/$/, "");
}

async function checkAsset(baseUrl, asset) {
  const url = `${baseUrl}${asset}`;
  try {
    const res = await fetch(url, { method: "HEAD", redirect: "follow" });
    const ok = res.status === 200;
    const label = ok ? "PASS" : "FAIL";
    console.log(`  [${label}] ${url}  →  HTTP ${res.status}`);
    return ok;
  } catch (err) {
    console.log(`  [FAIL] ${url}  →  ${err.message}`);
    return false;
  }
}

async function main() {
  const baseUrl = resolveBaseUrl();
  console.log(`\nStatic-asset smoke test against: ${baseUrl}\n`);

  const results = await Promise.all(
    ASSETS.map((asset) => checkAsset(baseUrl, asset))
  );

  const passed = results.filter(Boolean).length;
  const failed = results.length - passed;

  console.log(`\n${passed}/${results.length} assets OK`);

  if (failed > 0) {
    console.error(
      `\n${failed} asset(s) returned a non-200 status. Check the deploy output and base-path config.\n`
    );
    process.exit(1);
  }

  console.log("\nAll static assets are reachable.\n");
}

main();
