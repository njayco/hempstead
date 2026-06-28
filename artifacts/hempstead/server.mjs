#!/usr/bin/env node
/**
 * Production static-file server for Hempstead.co.
 *
 * Serves the Vite build output (dist/public/) and — on every startup after
 * a deploy — runs the smoke test against the live server to confirm all
 * critical static assets are reachable.  Results are written to stdout so
 * they appear in Replit deployment logs and can be monitored via
 * fetch_deployment_logs.
 *
 * Start: node artifacts/hempstead/server.mjs   (or via pnpm serve:prod)
 */

import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PORT = Number(process.env.PORT);
if (!PORT) {
  console.error("PORT environment variable is required");
  process.exit(1);
}

const DIST = path.join(__dirname, "dist/public");

if (!fs.existsSync(DIST)) {
  console.error(`Build output not found: ${DIST}`);
  console.error('Run "pnpm --filter @workspace/hempstead run build" first.');
  process.exit(1);
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js":   "application/javascript; charset=utf-8",
  ".css":  "text/css; charset=utf-8",
  ".png":  "image/png",
  ".jpg":  "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg":  "image/svg+xml",
  ".webp": "image/webp",
  ".ico":  "image/x-icon",
  ".txt":  "text/plain",
  ".json": "application/json",
  ".woff":  "font/woff",
  ".woff2": "font/woff2",
};

function serveFile(filePath, res) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME[ext] || "application/octet-stream";
  const stat = fs.statSync(filePath);
  res.writeHead(200, {
    "Content-Type": contentType,
    "Content-Length": stat.size,
    "Cache-Control":
      ext === ".html"
        ? "no-cache, no-store, must-revalidate"
        : "public, max-age=31536000, immutable",
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  try {
    const urlPath = decodeURIComponent(req.url.split("?")[0]);
    const candidate = path.join(DIST, urlPath);

    if (!candidate.startsWith(DIST)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      serveFile(candidate, res);
    } else {
      serveFile(path.join(DIST, "index.html"), res);
    }
  } catch (err) {
    console.error("Request error:", err.message);
    res.writeHead(500);
    res.end("Internal Server Error");
  }
});

// ─── Post-deploy smoke test ───────────────────────────────────────────────────
// Runs on every server startup (i.e. after every deploy).
// Results are logged to stdout → visible in Replit deployment logs.

const SMOKE_ASSETS = [
  "/logo.png",
  "/favicon.svg",
  "/opengraph.jpg",
  "/hempstead-hero.jpg",
];

async function runPostDeploySmokeTest(baseUrl) {
  console.log("\n[smoke-test] Post-deploy asset verification started...");
  let allPassed = true;

  for (const asset of SMOKE_ASSETS) {
    const url = `${baseUrl}${asset}`;
    try {
      const res = await fetch(url, { method: "HEAD", redirect: "follow" });
      const ok = res.status === 200;
      console.log(`  [${ok ? "PASS" : "FAIL"}] ${asset}  →  HTTP ${res.status}`);
      if (!ok) allPassed = false;
    } catch (err) {
      console.log(`  [FAIL] ${asset}  →  ${err.message}`);
      allPassed = false;
    }
  }

  if (allPassed) {
    console.log("[smoke-test] All assets OK — deploy is healthy.\n");
  } else {
    console.error(
      "[smoke-test] ALERT: One or more static assets returned non-200.\n" +
        "  Residents may see broken images. Check Replit deployment logs and\n" +
        "  verify the build output contains all expected files in dist/public/.\n"
    );
  }
  return allPassed;
}

server.listen(PORT, async () => {
  console.log(`Hempstead.co serving from ${DIST} on port ${PORT}`);

  // Brief pause to let the server fully bind before self-testing
  await new Promise((res) => setTimeout(res, 500));
  await runPostDeploySmokeTest(`http://localhost:${PORT}`);
});
