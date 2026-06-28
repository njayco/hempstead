import * as https from "https";

const ADELPHI_EVENTS_URL = "https://www.adelphi.edu/events/";
const ADELPHI_BASE = "https://www.adelphi.edu";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

function get(url: string, redirectCount = 0): Promise<string> {
  return new Promise((resolve, reject) => {
    if (redirectCount > 5) {
      reject(new Error("Too many redirects"));
      return;
    }
    const parsed = new URL(url);
    const req = https.get(
      {
        hostname: parsed.hostname,
        path: parsed.pathname + parsed.search,
        headers: { "User-Agent": UA, Accept: "*/*" },
      },
      (res) => {
        if (
          res.statusCode &&
          res.statusCode >= 300 &&
          res.statusCode < 400 &&
          res.headers.location
        ) {
          const loc = res.headers.location.startsWith("http")
            ? res.headers.location
            : `${parsed.protocol}//${parsed.hostname}${res.headers.location}`;
          get(loc, redirectCount + 1).then(resolve).catch(reject);
          return;
        }
        if (res.statusCode && res.statusCode >= 400) {
          res.resume();
          reject(new Error(`HTTP ${res.statusCode} for ${url}`));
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
      reject(new Error("Request timed out"));
    });
  });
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
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x[0-9a-fA-F]+;/g, "")
    .replace(/&[a-zA-Z]+;/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractTag(xml: string, tag: string): string {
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

function mapAdelphiCategory(title: string, description: string): string {
  const t = (title + " " + description).toLowerCase();
  if (t.includes("music") || t.includes("concert") || t.includes("recital") || t.includes("performance")) return "Music";
  if (t.includes("sport") || t.includes("athletic") || t.includes("game") || t.includes("match")) return "Sports";
  if (t.includes("health") || t.includes("wellness") || t.includes("medical") || t.includes("nursing")) return "Health";
  if (t.includes("career") || t.includes("job") || t.includes("employment") || t.includes("fair")) return "Business";
  if (t.includes("festival") || t.includes("celebration") || t.includes("gala")) return "Festival";
  if (t.includes("art") || t.includes("exhibit") || t.includes("gallery") || t.includes("theatre")) return "Arts";
  if (t.includes("lecture") || t.includes("seminar") || t.includes("conference") || t.includes("workshop")) return "Education";
  return "Education";
}

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

interface JsonLdEvent {
  "@type"?: string;
  name?: string;
  startDate?: string;
  endDate?: string;
  description?: string;
  location?: { name?: string; address?: string } | string;
  image?: string | { url?: string };
}

function extractJsonLd(html: string): JsonLdEvent | null {
  const scriptMatches = [
    ...html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi),
  ];
  for (const match of scriptMatches) {
    try {
      const raw = match[1]!.trim();
      const parsed: unknown = JSON.parse(raw);
      const candidates = Array.isArray(parsed) ? parsed : [parsed];
      for (const candidate of candidates) {
        const obj = candidate as Record<string, unknown>;
        if (obj["@type"] === "Event" || obj["@type"] === "EducationEvent") {
          return obj as JsonLdEvent;
        }
        if (Array.isArray(obj["@graph"])) {
          for (const node of obj["@graph"] as unknown[]) {
            const n = node as Record<string, unknown>;
            if (n["@type"] === "Event" || n["@type"] === "EducationEvent") {
              return n as JsonLdEvent;
            }
          }
        }
      }
    } catch {
      continue;
    }
  }
  return null;
}

async function scrapeAdelphiDetail(url: string): Promise<{
  description: string;
  imageUrl: string | null;
  location: string;
  startDate: Date | null;
  endDate: Date | null;
}> {
  try {
    const html = await get(url);

    const jsonLd = extractJsonLd(html);

    let startDate: Date | null = null;
    let endDate: Date | null = null;

    if (jsonLd?.startDate) {
      const d = new Date(jsonLd.startDate);
      if (!isNaN(d.getTime())) startDate = d;
    }
    if (!startDate) {
      const dtStart =
        html.match(/<(?:abbr|time)[^>]+class="[^"]*dtstart[^"]*"[^>]+(?:title|datetime)="([^"]+)"/i) ||
        html.match(/<(?:abbr|time)[^>]+(?:title|datetime)="([^"]+)"[^>]*class="[^"]*dtstart[^"]*"/i);
      if (dtStart && dtStart[1]) {
        const d = new Date(dtStart[1]!);
        if (!isNaN(d.getTime())) startDate = d;
      }
    }
    if (!startDate) {
      const timeMatches = [...html.matchAll(/<time[^>]+datetime="([^"]+)"/gi)];
      for (const tm of timeMatches) {
        const d = new Date(tm[1]!);
        if (!isNaN(d.getTime())) {
          startDate = d;
          break;
        }
      }
    }
    if (!startDate) {
      const metaDate = html.match(/<meta[^>]+(?:name|property)="(?:article:published_time|event:start_time)"[^>]+content="([^"]+)"/i);
      if (metaDate && metaDate[1]) {
        const d = new Date(metaDate[1]!);
        if (!isNaN(d.getTime())) startDate = d;
      }
    }

    if (jsonLd?.endDate) {
      const d = new Date(jsonLd.endDate);
      if (!isNaN(d.getTime())) endDate = d;
    }
    if (!endDate) {
      const dtEnd =
        html.match(/<(?:abbr|time)[^>]+class="[^"]*dtend[^"]*"[^>]+(?:title|datetime)="([^"]+)"/i) ||
        html.match(/<(?:abbr|time)[^>]+(?:title|datetime)="([^"]+)"[^>]*class="[^"]*dtend[^"]*"/i);
      if (dtEnd && dtEnd[1]) {
        const d = new Date(dtEnd[1]!);
        if (!isNaN(d.getTime())) endDate = d;
      }
    }

    let description = "";
    if (jsonLd?.description) {
      description = stripHtml(String(jsonLd.description)).trim();
    }
    if (!description) {
      const ogDesc = html.match(/<meta[^>]+(?:name="description"|property="og:description")[^>]+content="([^"]+)"/i);
      const descEl = html.match(/class="[^"]*(?:event-description|entry-content|post-content|field-body|event-detail-description)[^"]*"[^>]*>([\s\S]*?)<\/(?:div|section|article)>/i);
      const rawDesc = descEl ? descEl[1]! : (ogDesc ? ogDesc[1]! : "");
      description = stripHtml(rawDesc).trim();
    }

    let imageUrl: string | null = null;
    if (jsonLd?.image) {
      if (typeof jsonLd.image === "string") {
        imageUrl = jsonLd.image;
      } else if (typeof jsonLd.image === "object" && jsonLd.image.url) {
        imageUrl = jsonLd.image.url;
      }
    }
    if (!imageUrl) {
      const ogImage = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i);
      if (ogImage && ogImage[1]) imageUrl = ogImage[1]!;
    }
    if (!imageUrl) {
      const imgMatch = html.match(/<img[^>]+class="[^"]*(?:event-image|wp-post-image|attachment-|hero)[^"]*"[^>]+src="([^"]+)"/i);
      if (imgMatch && imgMatch[1]) {
        const src = imgMatch[1]!;
        imageUrl = src.startsWith("http") ? src : `${ADELPHI_BASE}${src}`;
      }
    }

    let location = "";
    if (jsonLd?.location) {
      if (typeof jsonLd.location === "string") {
        location = jsonLd.location;
      } else if (typeof jsonLd.location === "object") {
        location = jsonLd.location.name || String(jsonLd.location.address || "") || "";
      }
    }
    if (!location) {
      const locationMatch = html.match(/class="[^"]*(?:event-location|location|venue|tribe-venue|field-location)[^"]*"[^>]*>([\s\S]*?)<\/(?:div|p|address|span)>/i);
      if (locationMatch) location = stripHtml(locationMatch[1]!).replace(/\s+/g, " ").trim();
    }

    return { description, imageUrl, location, startDate, endDate };
  } catch {
    return { description: "", imageUrl: null, location: "", startDate: null, endDate: null };
  }
}

export interface CollegeEvent {
  title: string;
  description: string;
  category: string;
  organization: string;
  location: string;
  startDate: Date;
  endDate: Date | null;
  imageUrl: string | null;
  sourceId: string;
  sourceUrl: string | null;
}

async function tryRss(): Promise<CollegeEvent[] | null> {
  const rssUrls = [
    `${ADELPHI_EVENTS_URL}feed/`,
    `${ADELPHI_BASE}/feed/?post_type=tribe_events`,
    `${ADELPHI_BASE}/events/feed/`,
    `${ADELPHI_EVENTS_URL}?feed=rss2`,
  ];

  for (const rssUrl of rssUrls) {
    try {
      const xml = await get(rssUrl);
      if (!xml.includes("<item>") && !xml.includes("<item ")) continue;

      const itemMatches = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)];
      if (itemMatches.length === 0) continue;

      const results: CollegeEvent[] = [];

      for (const itemMatch of itemMatches) {
        const item = itemMatch[1]!;
        const title = stripHtml(extractTag(item, "title")).replace(/\s+/g, " ").trim();
        if (!title) continue;

        const link = extractTag(item, "link") || extractTag(item, "guid");
        const idMatch = link.match(/\?p=(\d+)/) || link.match(/\/(\d+)\/?$/) || link.match(/[?&]id=(\d+)/);
        const eventId = idMatch ? idMatch[1]! : slugify(title);
        const sourceId = `adelphi:EVENT:${eventId}`;

        const pubDate = extractTag(item, "pubDate");
        let startDate: Date | null = null;
        const startStr = extractTag(item, "ev:startdate") || extractTag(item, "startDate") || pubDate;
        if (startStr) {
          const d = new Date(startStr);
          if (!isNaN(d.getTime())) startDate = d;
        }
        if (!startDate) continue;

        const endStr = extractTag(item, "ev:enddate") || extractTag(item, "endDate");
        let endDate: Date | null = null;
        if (endStr) {
          const d = new Date(endStr);
          if (!isNaN(d.getTime())) endDate = d;
        }

        const rawDesc = extractTag(item, "description") || extractTag(item, "content:encoded");
        const rssDescription = stripHtml(rawDesc).trim() || title;
        const rssLocationRaw = extractTag(item, "ev:location") || extractTag(item, "location") || "";
        const rssLocation = stripHtml(rssLocationRaw).trim() || "Adelphi University";

        const detail = await scrapeAdelphiDetail(link).catch(() => ({
          description: "",
          imageUrl: null,
          location: "",
          startDate: null,
          endDate: null,
        }));

        if (detail.startDate && !isNaN(detail.startDate.getTime())) {
          startDate = detail.startDate;
        }
        if (detail.endDate && !isNaN(detail.endDate.getTime())) {
          endDate = detail.endDate;
        }

        const description = detail.description || rssDescription;
        const location = detail.location || rssLocation;
        const category = mapAdelphiCategory(title, description);

        results.push({
          title,
          description,
          category,
          organization: "Adelphi University",
          location,
          startDate,
          endDate,
          imageUrl: detail.imageUrl,
          sourceId,
          sourceUrl: link || null,
        });
      }

      if (results.length > 0) return results;
    } catch {
      continue;
    }
  }
  return null;
}

async function scrapeListingPage(): Promise<CollegeEvent[]> {
  const html = await get(ADELPHI_EVENTS_URL);
  const results: CollegeEvent[] = [];

  const articleMatches = [
    ...html.matchAll(/<(?:article|div)[^>]+class="[^"]*(?:tribe-event|views-row|event-item|event-listing|eventcard)[^"]*"[^>]*>([\s\S]*?)<\/(?:article|div)>/gi),
  ];

  const processedLinks = new Set<string>();

  for (const articleMatch of articleMatches) {
    const block = articleMatch[1]!;

    const titleMatch =
      block.match(/<h[1-4][^>]*>[\s\S]*?<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i) ||
      block.match(/<a[^>]+href="([^"]+)"[^>]*class="[^"]*(?:title|event-link)[^"]*"[^>]*>([\s\S]*?)<\/a>/i);

    if (!titleMatch) continue;
    const rawLink = titleMatch[1]!;
    const link = rawLink.startsWith("http") ? rawLink : `${ADELPHI_BASE}${rawLink}`;
    const rawTitle = titleMatch[2]!;
    const title = stripHtml(rawTitle).replace(/\s+/g, " ").trim();
    if (!title || processedLinks.has(link)) continue;
    processedLinks.add(link);

    const idMatch = link.match(/\/(\d+)\/?$/) || link.match(/\?p=(\d+)/) || link.match(/[?&]id=(\d+)/);
    const eventId = idMatch ? idMatch[1]! : slugify(title);
    const sourceId = `adelphi:EVENT:${eventId}`;

    const detail = await scrapeAdelphiDetail(link).catch(() => ({
      description: title,
      imageUrl: null,
      location: "Adelphi University",
      startDate: null,
      endDate: null,
    }));

    let startDate = detail.startDate;
    if (!startDate) {
      const dateMatch = block.match(/<(?:abbr|time)[^>]+(?:title|datetime)="([^"]+)"/i);
      if (!dateMatch) continue;
      const d = new Date(dateMatch[1]!);
      if (isNaN(d.getTime())) continue;
      startDate = d;
    }
    if (!startDate) continue;

    const location = detail.location || "Adelphi University";
    const description = detail.description || title;
    const category = mapAdelphiCategory(title, description);

    results.push({
      title,
      description,
      category,
      organization: "Adelphi University",
      location,
      startDate,
      endDate: detail.endDate,
      imageUrl: detail.imageUrl,
      sourceId,
      sourceUrl: link,
    });
  }

  return results;
}

export async function fetchAdelphiEvents(): Promise<CollegeEvent[]> {
  const rssResults = await tryRss();
  if (rssResults && rssResults.length > 0) return rssResults;
  return scrapeListingPage();
}
