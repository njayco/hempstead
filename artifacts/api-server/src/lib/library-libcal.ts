import * as https from "https";

const LIBCAL_BASE = "https://hempsteadlibrary.libcal.com";
const LIBCAL_IID = "6792";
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
          const location = res.headers.location.startsWith("http")
            ? res.headers.location
            : `${parsed.protocol}//${parsed.hostname}${res.headers.location}`;
          get(location, redirectCount + 1).then(resolve).catch(reject);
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

function parseLibCalDateTime(date: string, time: string): Date | null {
  if (!date) return null;
  const timeStr = time || "00:00:00";
  try {
    const d = new Date(`${date}T${timeStr}`);
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

function mapLibCalCategory(categories: string[], title: string): string {
  const allText = (categories.join(" ") + " " + title).toLowerCase();
  if (allText.includes("health") || allText.includes("wellness") || allText.includes("medical") || allText.includes("mammogram")) {
    return "Health";
  }
  if (allText.includes("job") || allText.includes("career") || allText.includes("employment") || allText.includes("resume")) {
    return "Business";
  }
  if (allText.includes("music") || allText.includes("concert") || allText.includes("performance") || allText.includes("dance")) {
    return "Music";
  }
  if (allText.includes("sport") || allText.includes("fitness") || allText.includes("exercise")) {
    return "Sports";
  }
  if (allText.includes("festival") || allText.includes("fair") || allText.includes("celebration")) {
    return "Festival";
  }
  if (allText.includes("class") || allText.includes("workshop") || allText.includes("learn") || allText.includes("tutoring")) {
    return "Education";
  }
  return "Community";
}

async function discoverCalendarIds(): Promise<string[]> {
  try {
    const html = await get(`${LIBCAL_BASE}/calendar`);
    const ids = [...html.matchAll(/data-cal_id="(\d+)"/g)].map((m) => m[1]!);
    const unique = [...new Set(ids)].filter(Boolean);
    return unique.length > 0 ? unique : ["21358"];
  } catch {
    return ["21358"];
  }
}

async function scrapeDetailImage(eventId: string): Promise<string | null> {
  try {
    const html = await get(`${LIBCAL_BASE}/event/${eventId}`);
    const ogImage = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i);
    if (ogImage && ogImage[1]) return ogImage[1];
    const featImg = html.match(/<img[^>]+class="[^"]*s-lc-event-fi[^"]*"[^>]+src="([^"]+)"/i);
    if (featImg && featImg[1]) return featImg[1];
  } catch {
  }
  return null;
}

function buildMonthDates(): string[] {
  const dates: string[] = [];
  const now = new Date();
  for (let i = 0; i < 3; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    dates.push(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`,
    );
  }
  return dates;
}

async function fetchFeedItems(calId: string, dateStr: string): Promise<LibraryEvent[]> {
  const url = `${LIBCAL_BASE}/rss.php?iid=${LIBCAL_IID}&m=month&cid=${calId}&d=${dateStr}`;
  let xml: string;
  try {
    xml = await get(url);
  } catch {
    return [];
  }

  if (!xml.includes("<item>") && !xml.includes("<item ")) {
    return [];
  }

  const itemMatches = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)];
  const results: LibraryEvent[] = [];

  for (const itemMatch of itemMatches) {
    const item = itemMatch[1]!;

    const title = stripHtml(extractTag(item, "title")).replace(/\s+/g, " ").trim();
    if (!title) continue;

    const link = extractTag(item, "link") || extractTag(item, "guid");
    const eventIdMatch = link.match(/\/event\/(\d+)/i);
    if (!eventIdMatch) continue;
    const eventId = eventIdMatch[1]!;
    const sourceId = `hempsteadlibrary:LIBCAL:${eventId}`;

    const libcalDate = extractTag(item, "libcal:date");
    const libcalStart = extractTag(item, "libcal:start");
    const libcalEnd = extractTag(item, "libcal:end");

    const startDate = parseLibCalDateTime(libcalDate, libcalStart);
    if (!startDate) continue;

    const endDate = libcalEnd ? parseLibCalDateTime(libcalDate, libcalEnd) : null;

    const rawDesc = extractTag(item, "libcal:description") || extractTag(item, "description");
    const description = stripHtml(rawDesc).trim() || title;

    const locationRaw = extractTag(item, "libcal:location");
    const location = locationRaw.trim() || "Hempstead Public Library";

    const categoryMatches = [...item.matchAll(/<category[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/category>/gi)];
    const categories = categoryMatches.map((m) => stripHtml(m[1]!).trim()).filter(Boolean);
    const category = mapLibCalCategory(categories, title);

    const featImage = extractTag(item, "libcal:feat_image").trim();
    let imageUrl: string | null = featImage || null;

    if (!imageUrl) {
      imageUrl = await scrapeDetailImage(eventId);
    }

    results.push({
      title,
      description,
      category,
      organization: "Hempstead Public Library",
      location,
      startDate,
      endDate,
      imageUrl,
      sourceId,
    });
  }

  return results;
}

export interface LibraryEvent {
  title: string;
  description: string;
  category: string;
  organization: string;
  location: string;
  startDate: Date;
  endDate: Date | null;
  imageUrl: string | null;
  sourceId: string;
}

export async function fetchLibraryEvents(): Promise<LibraryEvent[]> {
  const calendarIds = await discoverCalendarIds();
  const monthDates = buildMonthDates();
  const seenIds = new Set<string>();
  const allResults: LibraryEvent[] = [];

  for (const calId of calendarIds) {
    for (const dateStr of monthDates) {
      const events = await fetchFeedItems(calId, dateStr);
      for (const evt of events) {
        if (!seenIds.has(evt.sourceId)) {
          seenIds.add(evt.sourceId);
          allResults.push(evt);
        }
      }
    }
  }

  return allResults;
}
