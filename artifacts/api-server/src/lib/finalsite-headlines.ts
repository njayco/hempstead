import * as https from "https";
import { logger } from "./logger";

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
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9",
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
        res.on("data", (c: Buffer) => (body += c.toString()));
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

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function stripHtml(html: string): string {
  return decodeEntities(
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
  );
}

export interface FinalsiteHeadline {
  sourceId: string;
  title: string;
  imageUrl: string | null;
  link: string;
  isInternal: boolean;
  body: string;
  summary: string;
}

function pick512Image(dataSizes: string): string | null {
  try {
    const sizes: Array<{ width: number; url: string }> = JSON.parse(dataSizes);
    const entry512 = sizes.find((s) => s.width === 512);
    if (entry512) return entry512.url;
    const sorted = sizes.slice().sort((a, b) => Math.abs(a.width - 512) - Math.abs(b.width - 512));
    return sorted[0]?.url ?? null;
  } catch {
    return null;
  }
}

async function scrapeFinalsiteArticleBody(url: string): Promise<{ body: string; summary: string }> {
  try {
    const html = await get(url);
    const bodyAreaMatch = html.match(
      /class="[^"]*(?:fsBody|fsPostDetail|fsPostBody|field-item|fsArticle|article-body|post-body|fsPostContent)[^"]*"[^>]*>([\s\S]*?)<\/(?:div|section|article)>/i,
    );
    const searchArea = bodyAreaMatch ? bodyAreaMatch[1]! : "";
    if (!searchArea) return { body: "", summary: "" };

    const plain = stripHtml(searchArea);
    const summary = plain.slice(0, 300).replace(/\s+/g, " ").trim();
    return { body: plain, summary };
  } catch (err) {
    logger.warn({ err, url }, "Failed to scrape Finalsite article body");
    return { body: "", summary: "" };
  }
}

/**
 * Extracts the article title from the article HTML.
 *
 * Finalsite listing pages render the title in the `title` attribute of the
 * `.fsCroppedImage` div (or the `alt` of its child img).  The inner text of
 * the `<a class="fsPostLink">` elements is empty on the listing page and was
 * always producing an empty string — the root cause of zero articles being
 * inserted.
 */
function extractTitle(articleHtml: string): string {
  // 1. fsCroppedImage div's title attribute (most reliable — always present when there's an image)
  const croppedTitleMatch = articleHtml.match(/class="[^"]*fsCroppedImage[^"]*"[^>]*\btitle="([^"]*)"/i)
    ?? articleHtml.match(/\btitle="([^"]*)"[^>]*class="[^"]*fsCroppedImage[^"]*"/i);
  if (croppedTitleMatch?.[1]) {
    return decodeEntities(croppedTitleMatch[1].trim());
  }

  // 2. img alt attribute (fsStyleSROnly images always carry the title as alt text)
  const altMatch = articleHtml.match(/<img[^>]*\balt="([^"]*)"[^>]*class="[^"]*fsStyleSROnly[^"]*"/i)
    ?? articleHtml.match(/<img[^>]*class="[^"]*fsStyleSROnly[^"]*"[^>]*\balt="([^"]*)"/i);
  if (altMatch?.[1]) {
    return decodeEntities(altMatch[1].trim());
  }

  // 3. Fallback: parse slug from data-slug attribute
  //    e.g. ".../post/hempstead-robotics-team-wins-1780321926132" → "Hempstead robotics team wins"
  const slugMatch = articleHtml.match(/\bdata-slug="([^"]*)"/i);
  if (slugMatch?.[1]) {
    const postPart = slugMatch[1].split("/post/")[1] ?? slugMatch[1];
    const withoutTimestamp = postPart.replace(/-\d{13}$/, "");
    const title = withoutTimestamp.replace(/-/g, " ").trim();
    if (title) {
      return title.charAt(0).toUpperCase() + title.slice(1);
    }
  }

  return "";
}

export async function fetchFinalsiteHeadlines(
  url: string,
  sourcePrefix: string,
): Promise<FinalsiteHeadline[]> {
  logger.info({ url, sourcePrefix }, "Finalsite: fetching headlines page");

  let html: string;
  try {
    html = await get(url);
  } catch (err) {
    logger.error({ err, url }, "Finalsite: failed to fetch headlines page");
    throw err;
  }

  logger.info({ url, bytes: html.length }, "Finalsite: page fetched");

  const results: FinalsiteHeadline[] = [];
  const baseOrigin = new URL(url).origin;

  const articleRegex = /<article[^>]+\bdata-post-id="(\d+)"[^>]*>([\s\S]*?)<\/article>/gi;
  let articleMatch: RegExpExecArray | null;
  let articleCount = 0;

  while ((articleMatch = articleRegex.exec(html)) !== null) {
    articleCount++;
    const postId = articleMatch[1]!;
    const articleHtml = articleMatch[2]!;
    const sourceId = `${sourcePrefix}:post:${postId}`;

    // Extract the link from any fsPostLink anchor (thumbnail or title div)
    const hrefMatch = articleHtml.match(/class="[^"]*fsPostLink[^"]*"[^>]*\bhref="([^"]*)"/i)
      ?? articleHtml.match(/\bhref="([^"]*)"[^>]*class="[^"]*fsPostLink[^"]*"/i);
    const rawHref = hrefMatch?.[1]?.trim() ?? "";

    if (!rawHref) {
      logger.warn({ sourceId }, "Finalsite: no link found for article, skipping");
      continue;
    }

    const link = rawHref.startsWith("http")
      ? rawHref
      : `${baseOrigin}${rawHref.startsWith("/") ? "" : "/"}${rawHref}`;

    const rawTitle = extractTitle(articleHtml);
    if (!rawTitle) {
      logger.warn({ sourceId, link }, "Finalsite: could not extract title, skipping");
      continue;
    }

    const isInternal = link.startsWith(baseOrigin);

    // Extract image from data-image-sizes on the fsCroppedImage div
    const dataSizesMatch = articleHtml.match(/\bdata-image-sizes="([^"]*)"/i);
    let imageUrl: string | null = null;
    if (dataSizesMatch) {
      const decoded = dataSizesMatch[1]!
        .replace(/&quot;/g, '"')
        .replace(/&#039;/g, "'")
        .replace(/&amp;/g, "&")
        .replace(/%22/g, '"')
        .replace(/%7B/g, "{")
        .replace(/%7D/g, "}")
        .replace(/%2C/g, ",");
      imageUrl = pick512Image(decoded);
    }

    let body = "";
    let summary = "";
    if (isInternal) {
      const scraped = await scrapeFinalsiteArticleBody(link);
      body = scraped.body;
      summary = scraped.summary;
    }

    results.push({ sourceId, title: rawTitle, imageUrl, link, isInternal, body, summary });
  }

  logger.info(
    { url, articleCount, parsed: results.length },
    "Finalsite: headline parsing complete",
  );

  return results;
}
