import * as https from "https";
import * as http from "http";
import * as crypto from "crypto";
import { logger } from "./logger";

const NEWS12_RSS_URL =
  "https://news.google.com/rss/search?q=hempstead+site:longisland.news12.com&hl=en-US&gl=US&ceid=US:en";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

function get(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const req = https.get(
      {
        hostname: parsed.hostname,
        path: parsed.pathname + parsed.search,
        headers: {
          "User-Agent": UA,
          Accept: "application/rss+xml, application/xml, text/xml, */*",
          "Accept-Encoding": "identity",
          "Accept-Language": "en-US,en;q=0.9",
        },
      },
      (res) => {
        if (
          res.statusCode &&
          res.statusCode >= 300 &&
          res.statusCode < 400 &&
          res.headers.location
        ) {
          const location = res.headers.location;
          const next = location.startsWith("http")
            ? location
            : `${parsed.protocol}//${parsed.host}${location}`;
          res.resume();
          get(next).then(resolve).catch(reject);
          return;
        }
        if (res.statusCode && res.statusCode >= 400) {
          res.resume();
          reject(new Error(`HTTP ${res.statusCode} from ${url}`));
          return;
        }
        let body = "";
        res.on("data", (c: Buffer) => (body += c.toString("utf8")));
        res.on("end", () => resolve(body));
      },
    );
    req.on("error", reject);
    req.setTimeout(15000, () => {
      req.destroy();
      reject(new Error(`Request timed out: ${url}`));
    });
  });
}

function resolveRedirectUrl(url: string, maxRedirects = 5): Promise<string> {
  return new Promise((resolve) => {
    const attemptHead = (currentUrl: string, remaining: number) => {
      if (remaining <= 0) {
        resolve(currentUrl);
        return;
      }
      try {
        const parsed = new URL(currentUrl);
        const mod = parsed.protocol === "https:" ? https : http;
        const req = mod.request(
          {
            method: "HEAD",
            hostname: parsed.hostname,
            path: parsed.pathname + parsed.search,
            headers: {
              "User-Agent": UA,
              "Accept-Encoding": "identity",
            },
          },
          (res) => {
            if (
              res.statusCode &&
              res.statusCode >= 300 &&
              res.statusCode < 400 &&
              res.headers.location
            ) {
              let nextUrl = res.headers.location;
              if (!nextUrl.startsWith("http")) {
                nextUrl = `${parsed.protocol}//${parsed.host}${nextUrl}`;
              }
              res.resume();
              attemptHead(nextUrl, remaining - 1);
            } else {
              res.resume();
              resolve(currentUrl);
            }
          },
        );
        req.on("error", () => resolve(currentUrl));
        req.setTimeout(5000, () => {
          req.destroy();
          resolve(currentUrl);
        });
        req.end();
      } catch {
        resolve(currentUrl);
      }
    };
    attemptHead(url, maxRedirects);
  });
}

function extractTag(xml: string, tag: string): string {
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = xml.match(new RegExp(`<${escaped}[^>]*>([\\s\\S]*?)<\\/${escaped}>`, "i"));
  return m ? m[1]!.trim() : "";
}

function extractCdataOrText(xml: string, tag: string): string {
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = xml.match(
    new RegExp(
      `<${escaped}[^>]*>(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([\\s\\S]*?))<\\/${escaped}>`,
      "i",
    ),
  );
  if (!m) return "";
  return (m[1] ?? m[2] ?? "").trim();
}

function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Google News titles include a " - News12 | Long Island" suffix — strip it.
 */
function cleanTitle(raw: string): string {
  return raw
    .replace(/\s*[-|]\s*News\s*12\s*[\|]?\s*.*$/i, "")
    .replace(/\s*[-|]\s*News12\s*[\|]?\s*.*$/i, "")
    .trim();
}

function urlToSourceId(url: string): string {
  const hash = crypto.createHash("sha256").update(url).digest("hex").slice(0, 16);
  return `news12:${hash}`;
}

export interface News12Article {
  sourceId: string;
  title: string;
  link: string;
  summary: string;
  publishedAt: Date;
}

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

export async function fetchNews12Articles(): Promise<News12Article[]> {
  logger.info({ url: NEWS12_RSS_URL }, "News12: fetching Google News RSS");

  let xml: string;
  try {
    xml = await get(NEWS12_RSS_URL);
  } catch (err) {
    logger.error({ err, url: NEWS12_RSS_URL }, "News12: failed to fetch RSS feed");
    throw err;
  }

  logger.info({ bytes: xml.length }, "News12: RSS feed fetched");

  const itemMatches = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)];
  logger.info({ rawItemCount: itemMatches.length }, "News12: raw items found in feed");

  const now = Date.now();
  const pending: Array<{
    title: string;
    googleLink: string;
    summary: string;
    publishedAt: Date;
  }> = [];

  for (const itemMatch of itemMatches) {
    const item = itemMatch[1]!;

    const rawTitle = extractCdataOrText(item, "title") || extractTag(item, "title");
    const title = cleanTitle(stripHtml(rawTitle).replace(/\s+/g, " ").trim());
    if (!title) continue;

    const pubDateStr = extractTag(item, "pubDate");
    const publishedAt = pubDateStr ? new Date(pubDateStr) : new Date();
    if (isNaN(publishedAt.getTime())) continue;
    if (now - publishedAt.getTime() > NINETY_DAYS_MS) {
      logger.debug({ title, pubDate: pubDateStr }, "News12: skipping stale item");
      continue;
    }

    const rawLink = extractCdataOrText(item, "link") || extractTag(item, "link");
    if (!rawLink) continue;

    const rawDesc = extractCdataOrText(item, "description");
    const summary = stripHtml(rawDesc)
      .replace(/News12\s*\|\s*Long Island/gi, "")
      .slice(0, 500)
      .trim();

    pending.push({ title, googleLink: rawLink.trim(), summary, publishedAt });
  }

  logger.info({ pendingCount: pending.length }, "News12: items after date filter, resolving links");

  const resolvedLinks = await Promise.all(
    pending.map((a) => resolveRedirectUrl(a.googleLink)),
  );

  const results: News12Article[] = [];
  for (let i = 0; i < pending.length; i++) {
    const a = pending[i]!;
    const resolved = resolvedLinks[i]!;
    const canonicalLink = resolved.includes("news12.com") ? resolved : a.googleLink;
    const sourceId = urlToSourceId(canonicalLink);
    results.push({ ...a, link: canonicalLink, sourceId });
  }

  logger.info({ resultCount: results.length }, "News12: articles ready for upsert");
  return results;
}
