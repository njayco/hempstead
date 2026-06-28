import * as https from "https";
import * as http from "http";

const DIRECTORY_URL = "https://hempsteadchamber.com/directory/";
const BASE_URL = "https://hempsteadchamber.com";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

export interface ChamberMember {
  sourceId: string;
  name: string;
  category: string;
  description: string;
  address: string;
  phone: string | null;
  email: string | null;
  website: string | null;
  logoUrl: string | null;
}

function get(url: string, redirectCount = 0): Promise<string> {
  if (redirectCount > 5) return Promise.reject(new Error("Too many redirects"));
  return new Promise((resolve, reject) => {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return reject(new Error(`Invalid URL: ${url}`));
    }
    const lib = parsed.protocol === "https:" ? https : http;
    const req = (lib as typeof https).get(
      {
        hostname: parsed.hostname,
        path: parsed.pathname + parsed.search,
        headers: {
          "User-Agent": UA,
          Accept: "text/html,*/*",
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
          const next = res.headers.location.startsWith("http")
            ? res.headers.location
            : `${parsed.protocol}//${parsed.hostname}${res.headers.location}`;
          get(next, redirectCount + 1).then(resolve).catch(reject);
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
    req.setTimeout(20000, () => {
      req.destroy();
      reject(new Error("Request timed out"));
    });
  });
}

function checkForWafChallenge(body: string, url: string): void {
  if (body.length < 600 && body.includes("sgcaptcha")) {
    throw new Error(
      `Blocked by Sucuri WAF JavaScript challenge at ${url} — server IP is not permitted to scrape this site`,
    );
  }
}

async function fetchWithRetry(url: string, retries = 2): Promise<string> {
  try {
    const body = await get(url);
    checkForWafChallenge(body, url);
    return body;
  } catch (err) {
    if (retries > 0) {
      await new Promise((r) => setTimeout(r, 3000));
      return fetchWithRetry(url, retries - 1);
    }
    throw err;
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#8211;/g, "–")
    .replace(/&#8212;/g, "—")
    .replace(/&#8216;/g, "'")
    .replace(/&#8217;/g, "'")
    .replace(/&#8220;/g, '"')
    .replace(/&#8221;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function slugFromUrl(url: string): string | null {
  const m = url.match(/\/directory\/entry\/([^/?#]+)\/?/i);
  return m ? m[1]! : null;
}

/**
 * A card record carries three independent slices of the page HTML so that
 * each extractor can look in the right region without bleed between cards:
 *
 *  beforeChunk  – up to 800 chars BEFORE the first occurrence of the entry
 *                 link (where thumbnail images typically live)
 *  linkChunk    – the anchor tag itself (for the business name text)
 *  afterChunk   – from the entry link all the way to the START of the NEXT
 *                 entry link (where address, phone, etc. typically live)
 */
interface CardChunks {
  slug: string;
  beforeChunk: string;
  linkChunk: string;
  afterChunk: string;
}

/**
 * Split the page HTML into per-member card chunks.
 *
 * Strategy: collect all /directory/entry/{slug}/ link positions, then for
 * each de-duplicated slug build three bounded regions (before / link / after)
 * so extractors can find the image, name, and address without bleeding into
 * adjacent cards.
 */
function splitIntoCards(html: string): CardChunks[] {
  const entryRe = /href=["'][^"']*\/directory\/entry\/([^"'/?#]+)\/?[^"']*["']/gi;

  // First pass: collect all (index, slug) pairs in document order
  const hits: Array<{ index: number; slug: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = entryRe.exec(html)) !== null) {
    hits.push({ index: m.index, slug: m[1]! });
  }

  // De-duplicate: keep only first occurrence of each slug
  const seen = new Set<string>();
  const unique: Array<{ index: number; slug: string }> = [];
  for (const hit of hits) {
    if (!seen.has(hit.slug)) {
      seen.add(hit.slug);
      unique.push(hit);
    }
  }

  const cards: CardChunks[] = [];
  for (let i = 0; i < unique.length; i++) {
    const cur = unique[i]!;
    const prev = unique[i - 1];
    const next = unique[i + 1];

    // beforeChunk: from just past the previous link (or page start) back at most
    // 800 chars — enough to capture a thumbnail that precedes the title link.
    const prevEnd = prev ? prev.index + prev.slug.length + 30 : 0;
    const lookback = Math.min(800, cur.index - prevEnd);
    const beforeStart = Math.max(prevEnd, cur.index - lookback);
    const beforeChunk = html.slice(beforeStart, cur.index);

    // linkChunk: the anchor element itself (up to 300 chars after the href attr)
    const linkChunk = html.slice(cur.index, cur.index + 300);

    // afterChunk: from the link to the very start of the next entry link (full
    // distance, not half) so address/phone below the heading are always included.
    const nextStart = next ? next.index : html.length;
    const afterChunk = html.slice(cur.index, nextStart);

    cards.push({ slug: cur.slug, beforeChunk, linkChunk, afterChunk });
  }

  return cards;
}

/**
 * Extract the business name.
 * Looks in linkChunk (the anchor text) then in afterChunk headings.
 * Never looks in beforeChunk to avoid pulling in the previous card's heading.
 */
function extractCardName(card: CardChunks): string {
  const { linkChunk, afterChunk, slug } = card;

  // Linked text in the entry anchor — most reliable source
  const anchorTextRe =
    /href=["'][^"']*\/directory\/entry\/[^"'/?#]+\/?[^"']*["'][^>]*>([\s\S]{1,200}?)<\/a>/i;
  const anchorMatch = linkChunk.match(anchorTextRe);
  if (anchorMatch) {
    const name = stripHtml(anchorMatch[1]!).trim();
    if (name.length > 1 && name.length < 150) return name;
  }

  // Headings in the after region (some themes wrap the link inside an h2/h3)
  const headingRe = /<h[2-4][^>]*>([\s\S]{1,200}?)<\/h[2-4]>/gi;
  let hm: RegExpExecArray | null;
  while ((hm = headingRe.exec(afterChunk)) !== null) {
    const t = stripHtml(hm[1]!).trim();
    if (t.length > 1 && t.length < 150) return t;
  }

  // Slug fallback
  return slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Extract a street address.
 * Looks only in afterChunk so we never pull address from the previous card.
 */
function extractCardAddress(card: CardChunks): string {
  const chunk = card.afterChunk;

  // <address> tag
  const addrTag = chunk.match(/<address[^>]*>([\s\S]*?)<\/address>/i);
  if (addrTag) {
    const a = stripHtml(addrTag[1]!).trim();
    if (a.length > 3) return a;
  }

  // itemprop="streetAddress" or itemprop="address"
  const itemprop = chunk.match(
    /<[^>]+itemprop=["'](?:streetAddress|address)[^"']*["'][^>]*>([\s\S]*?)<\/[^>]+>/i,
  );
  if (itemprop) {
    const a = stripHtml(itemprop[1]!).trim();
    if (a.length > 3) return a;
  }

  // class containing "address"
  const classRe =
    /class=["'][^"']*address[^"']*["'][^>]*>([\s\S]{3,300}?)<\/(?:p|div|span|li|td)>/i;
  const classMatch = chunk.match(classRe);
  if (classMatch) {
    const a = stripHtml(classMatch[1]!).trim();
    if (a.length > 3 && a.length < 200) return a;
  }

  // Fallback: look for a line that looks like a street address (number + street word)
  const streetRe =
    /\b\d+\s+[A-Z][a-z]+(?:\s+(?:St|Ave|Blvd|Rd|Dr|Ln|Way|Ct|Pl|Pkwy|Hwy)\.?)?[^<\n]{0,60}/;
  const streetMatch = stripHtml(chunk).match(streetRe);
  if (streetMatch) return streetMatch[0]!.trim();

  return "";
}

/**
 * Extract the thumbnail/logo image URL.
 * Looks in beforeChunk first (thumbnail before the link), then afterChunk
 * (inline image after the link).  Never looks beyond the next card's boundary.
 */
function extractCardImage(card: CardChunks): string | null {
  const logoPatterns = [
    /class=["'][^"']*(?:logo|member-image|entry-image|thumbnail|listing-image|photo)[^"']*["'][^>]*>[\s\S]{0,200}?<img[^>]+src=["']([^"']+)["']/i,
    /<img[^>]+class=["'][^"']*(?:logo|member-image|entry-image|thumbnail|listing-image|photo)[^"']*["'][^>]+src=["']([^"']+)["']/i,
  ];

  for (const searchChunk of [card.beforeChunk, card.afterChunk]) {
    for (const re of logoPatterns) {
      const m = searchChunk.match(re);
      if (m) {
        const src = m[1]!.trim();
        if (!src.includes("data:") && src.length > 5) {
          return src.startsWith("http") ? src : BASE_URL + src;
        }
      }
    }
  }

  // Any <img> — check beforeChunk first (thumbnail), then afterChunk
  for (const searchChunk of [card.beforeChunk, card.afterChunk]) {
    const imgRe = /<img[^>]+src=["']([^"']+)["'][^>]*/gi;
    let m: RegExpExecArray | null;
    while ((m = imgRe.exec(searchChunk)) !== null) {
      const src = m[1]!.trim();
      if (src.startsWith("data:")) continue;
      if (/\.(gif|ico|svg)(\?|$)/i.test(src)) continue;
      const widthMatch = m[0]!.match(/width=["'](\d+)["']/i);
      if (widthMatch && parseInt(widthMatch[1]!, 10) < 20) continue;
      return src.startsWith("http") ? src : BASE_URL + src;
    }
  }

  return null;
}

/**
 * Extract a phone number from the card's afterChunk.
 * Prefers a tel: href (most reliable), then scans plain text.
 * Only looks within the current card's region to avoid bleed.
 */
function extractCardPhone(card: CardChunks): string | null {
  const chunk = card.afterChunk;

  // tel: href attribute
  const telHref = chunk.match(/href=["']tel:([^"']+)["']/i);
  if (telHref) return telHref[1]!.trim();

  // itemprop="telephone"
  const telItemprop = chunk.match(
    /<[^>]+itemprop=["']telephone["'][^>]*>([^<]+)<\/[^>]+>/i,
  );
  if (telItemprop) {
    const t = telItemprop[1]!.trim();
    if (t.length > 6) return t;
  }

  // class containing "phone" or "tel"
  const classRe =
    /class=["'][^"']*(?:phone|tel)[^"']*["'][^>]*>([\s\S]{3,60}?)<\/(?:p|div|span|li|td|a)>/i;
  const classMatch = chunk.match(classRe);
  if (classMatch) {
    const t = stripHtml(classMatch[1]!).trim();
    if (/\d{3}/.test(t)) return t;
  }

  // Plain-text phone pattern — common US formats
  const plainText = stripHtml(chunk);
  const phoneRe = /(\(?\d{3}\)?[\s.\-]?\d{3}[\s.\-]?\d{4})/;
  const phoneMatch = plainText.match(phoneRe);
  if (phoneMatch) return phoneMatch[1]!.trim();

  return null;
}

/** Parse one CardChunks record into a ChamberMember. */
function parseCard(card: CardChunks): ChamberMember {
  const name = extractCardName(card);
  const address = extractCardAddress(card);
  const logoUrl = extractCardImage(card);
  const phone = extractCardPhone(card);

  return {
    sourceId: card.slug,
    name: name || "Unknown Business",
    category: "Business",
    description: "",
    address,
    phone,
    email: null,
    website: null,
    logoUrl,
  };
}

/** Collect paginated listing page URLs (page 2, 3, …) from the first page. */
function collectNextPages(html: string, currentUrl: string): string[] {
  const pages: string[] = [];
  const seen = new Set<string>([currentUrl]);

  // WordPress-style: ?paged=N or /page/N/ within /directory/
  const pageRe =
    /href=["']([^"']*\/directory\/[^"']*(?:paged?=\d+|\/page\/\d+\/)[^"']*)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = pageRe.exec(html)) !== null) {
    let href = m[1]!;
    if (href.startsWith("/")) href = BASE_URL + href;
    if (!seen.has(href)) {
      seen.add(href);
      pages.push(href);
    }
  }

  // Also try rel="next"
  const nextRe = /<link[^>]+rel=["']next["'][^>]+href=["']([^"']+)["']/i;
  const nextMatch = html.match(nextRe);
  if (nextMatch) {
    let href = nextMatch[1]!;
    if (href.startsWith("/")) href = BASE_URL + href;
    if (!seen.has(href)) pages.push(href);
  }

  return pages;
}

export async function scrapeChamberDirectory(): Promise<ChamberMember[]> {
  // Fetch the first directory page
  const firstHtml = await fetchWithRetry(DIRECTORY_URL);
  const allHtmlPages: string[] = [firstHtml];

  // Collect and fetch any additional paginated pages
  const extraPages = collectNextPages(firstHtml, DIRECTORY_URL);
  for (const pageUrl of extraPages) {
    try {
      const html = await fetchWithRetry(pageUrl);
      allHtmlPages.push(html);
      await new Promise((r) => setTimeout(r, 600));
    } catch {
      // skip failed paginated pages — partial results are better than none
    }
  }

  // Parse member cards from every page
  const members: ChamberMember[] = [];
  const seenSlugs = new Set<string>();

  for (const html of allHtmlPages) {
    const cards = splitIntoCards(html);
    for (const card of cards) {
      if (seenSlugs.has(card.slug)) continue;
      seenSlugs.add(card.slug);
      const member = parseCard(card);
      members.push(member);
    }
  }

  return members;
}
