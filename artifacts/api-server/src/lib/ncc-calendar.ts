import * as https from "https";

const NCC_CALENDAR_URL =
  "https://calendar.ncc.edu/MasterCalendar/MasterCalendar.aspx";
const NCC_BASE = "https://calendar.ncc.edu";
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
        headers: {
          "User-Agent": UA,
          Accept:
            "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.5",
        },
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
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => resolve(Buffer.concat(chunks).toString("utf-8")));
      },
    );
    req.on("error", reject);
    req.setTimeout(20000, () => {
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
    .replace(/&#\d+;/g, "")
    .replace(/&[a-zA-Z]+;/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function mapNccCategory(title: string, description: string): string {
  const t = (title + " " + description).toLowerCase();
  if (
    t.includes("music") ||
    t.includes("concert") ||
    t.includes("performance") ||
    t.includes("recital")
  )
    return "Music";
  if (
    t.includes("sport") ||
    t.includes("athletic") ||
    t.includes("game") ||
    t.includes("match")
  )
    return "Sports";
  if (t.includes("health") || t.includes("wellness") || t.includes("medical"))
    return "Health";
  if (t.includes("career") || t.includes("job") || t.includes("employment"))
    return "Business";
  if (
    t.includes("festival") ||
    t.includes("fair") ||
    t.includes("celebration")
  )
    return "Festival";
  if (
    t.includes("art") ||
    t.includes("exhibit") ||
    t.includes("gallery") ||
    t.includes("theatre") ||
    t.includes("theater")
  )
    return "Arts";
  return "Education";
}

async function scrapeNccDetailPage(
  eventUrl: string,
): Promise<{ description: string | null; imageUrl: string | null }> {
  try {
    const html = await get(eventUrl);

    let description: string | null = null;
    const descPatterns = [
      /<div[^>]+(?:class|id)="[^"]*(?:event-description|EventDescription|EventDetails|event-details|description)[^"]*"[^>]*>([\s\S]*?)<\/div>/i,
      /<td[^>]+(?:class|id)="[^"]*(?:event-description|EventDescription)[^"]*"[^>]*>([\s\S]*?)<\/td>/i,
      /<span[^>]+(?:class|id)="[^"]*(?:event-description|EventDescription)[^"]*"[^>]*>([\s\S]*?)<\/span>/i,
    ];
    for (const pat of descPatterns) {
      const m = html.match(pat);
      if (m && m[1]) {
        const text = stripHtml(m[1]).trim();
        if (text.length > 10) {
          description = text;
          break;
        }
      }
    }

    let imageUrl: string | null = null;
    const ogImage = html.match(
      /<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i,
    );
    if (ogImage && ogImage[1]) {
      imageUrl = ogImage[1]!;
    } else {
      const flyerImg = html.match(
        /<img[^>]+src="([^"]*(?:flyer|event|calendar|photo|image)[^"]*)"/i,
      );
      if (flyerImg && flyerImg[1]) {
        const src = flyerImg[1]!;
        if (!src.includes("spacer") && !src.includes("blank")) {
          imageUrl = src.startsWith("http") ? src : `${NCC_BASE}${src}`;
        }
      }
    }

    return { description, imageUrl };
  } catch {
    return { description: null, imageUrl: null };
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

interface NccRawEvent {
  EventId: number;
  Title: string;
  Description: string | null;
  EventImageURL: string | null;
  EventDateTime: {
    EventDateTime: string;
    EventDuaration?: number;
    BaseDate?: string;
  };
  Location?: {
    Id: number;
    Name: string | null;
    Address: string | null;
  };
}

interface NccDayGroup {
  EventDate: string;
  Events: NccRawEvent[];
}

function parseEventGridData(html: string): NccRawEvent[] {
  const m = html.match(/var\s+eventGridData\s*=\s*(\[[\s\S]*?\]);\s*(?:var|<)/);
  if (!m) return [];

  let json: NccDayGroup[];
  try {
    json = JSON.parse(m[1]!);
  } catch {
    return [];
  }

  const seen = new Set<number>();
  const results: NccRawEvent[] = [];

  for (const day of json) {
    if (!Array.isArray(day.Events)) continue;
    for (const evt of day.Events) {
      if (!evt.EventId || seen.has(evt.EventId)) continue;
      seen.add(evt.EventId);
      results.push(evt);
    }
  }

  return results;
}

function parseNccEventDateTime(raw: string): Date | null {
  if (!raw) return null;
  const cleaned = raw.replace(/\s+/g, " ").trim();

  const m = cleaned.match(
    /(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2}):(\d{2})\s*(AM|PM)/i,
  );
  if (m) {
    const [, month, day, year, hour, minute, , ampm] = m;
    const d = new Date(`${month}/${day}/${year} ${hour}:${minute} ${ampm}`);
    if (!isNaN(d.getTime())) return d;
  }

  const d = new Date(cleaned);
  if (!isNaN(d.getTime())) return d;
  return null;
}

export async function fetchNccEvents(): Promise<CollegeEvent[]> {
  let html: string;
  try {
    html = await get(NCC_CALENDAR_URL);
  } catch (err) {
    throw new Error(
      `NCC Master Calendar unreachable: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  const rawEvents = parseEventGridData(html);
  if (rawEvents.length === 0) {
    return [];
  }

  const now = new Date();
  const cutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const events = await Promise.all(
    rawEvents.map(async (raw): Promise<CollegeEvent | null> => {
      const startDate = parseNccEventDateTime(raw.EventDateTime.EventDateTime);
      if (!startDate || startDate < cutoff) return null;

      const title = (raw.Title || "").trim();
      if (!title) return null;

      const descRaw = stripHtml(raw.Description || "").trim();

      const locationName =
        raw.Location?.Name?.trim() || "Nassau Community College";

      const sourceUrl = `${NCC_BASE}/MasterCalendar/EventDetails.aspx?EventID=${raw.EventId}`;

      let description = descRaw || title;
      let imageUrl: string | null = raw.EventImageURL || null;

      if (!descRaw || !imageUrl) {
        const detail = await scrapeNccDetailPage(sourceUrl).catch(() => ({
          description: null,
          imageUrl: null,
        }));
        if (!descRaw && detail.description) description = detail.description;
        if (!imageUrl && detail.imageUrl) imageUrl = detail.imageUrl;
      }

      const category = mapNccCategory(title, description);

      return {
        title,
        description,
        category,
        organization: "Nassau Community College",
        location: locationName,
        startDate,
        endDate: null,
        imageUrl,
        sourceId: `ncc:CALENDAR:${raw.EventId}`,
        sourceUrl,
      };
    }),
  );

  return events.filter((e): e is CollegeEvent => e !== null);
}
