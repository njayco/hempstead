import * as https from "https";

const RSS_URL =
  "https://www.villageofhempstead.org/RSSFeed.aspx?ModID=58&CID=All-calendar.xml";
const BASE_URL = "https://www.villageofhempstead.org";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

export const VILLAGE_FETCH_TIMEOUT_MS = 10_000;

function get(url: string, timeoutMs = VILLAGE_FETCH_TIMEOUT_MS): Promise<string> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const settle = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn();
    };

    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
      settle(() =>
        reject(new Error(`Village RSS fetch timed out after ${timeoutMs}ms`)),
      );
    }, timeoutMs);

    controller.signal.addEventListener("abort", () => req.destroy());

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
          settle(() =>
            get(res.headers.location as string, timeoutMs)
              .then(resolve)
              .catch(reject),
          );
          return;
        }
        let body = "";
        res.on("data", (c: Buffer) => (body += c.toString()));
        res.on("end", () => settle(() => resolve(body)));
      },
    );
    req.on("error", (err) => {
      settle(() => reject(err));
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
    .replace(/&nbsp;/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractTag(xml: string, tag: string): string {
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = xml.match(new RegExp(`<${escaped}[^>]*>([\\s\\S]*?)<\\/${escaped}>`, "i"));
  return m ? m[1]!.trim() : "";
}

function extractCdataOrText(xml: string, tag: string): string {
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = xml.match(
    new RegExp(`<${escaped}[^>]*>(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([\\s\\S]*?))<\\/${escaped}>`, "i"),
  );
  if (!m) return "";
  return (m[1] ?? m[2] ?? "").trim();
}

function parseDateTime(dateStr: string, timeStr: string): Date | null {
  const d = dateStr.trim().replace(/^\s+|\s+$/g, "");
  if (!d) return null;
  try {
    const startTime = timeStr.split("-")[0]?.trim() ?? "12:00 AM";
    return new Date(`${d} ${startTime}`);
  } catch {
    return null;
  }
}

function parseEndDateTime(dateStr: string, timeStr: string): Date | null {
  const d = dateStr.trim();
  if (!d) return null;
  const parts = timeStr.split("-");
  if (parts.length < 2) return null;
  const endTime = parts[1]!.trim();
  try {
    const dt = new Date(`${d} ${endTime}`);
    return isNaN(dt.getTime()) ? null : dt;
  } catch {
    return null;
  }
}

function mapCategory(title: string, location: string): string {
  const t = (title + " " + location).toLowerCase();
  if (t.includes("zoning")) return "Government";
  if (t.includes("board of trustees") || t.includes("trustee")) return "Government";
  if (t.includes("planning board")) return "Government";
  if (t.includes("fire commissioner") || t.includes("fire board")) return "Government";
  if (t.includes("public hearing")) return "Government";
  if (t.includes("justice court") || t.includes("court")) return "Government";
  if (t.includes("concert") || t.includes("music") || t.includes("performance")) return "Music";
  if (t.includes("festival")) return "Festival";
  if (t.includes("health") || t.includes("medical") || t.includes("dental")) return "Health";
  if (t.includes("sport") || t.includes("soccer") || t.includes("basketball")) return "Sports";
  if (t.includes("job") || t.includes("career") || t.includes("employment")) return "Business";
  if (t.includes("youth") || t.includes("children") || t.includes("kids")) return "Community";
  if (t.includes("library")) return "Community";
  if (t.includes("school") || t.includes("education")) return "Education";
  return "Civic";
}

async function scrapeFlyer(eid: string, timeoutMs: number): Promise<string | null> {
  try {
    const html = await get(`${BASE_URL}/Calendar.aspx?EID=${eid}`, timeoutMs);
    const bodyMatch = html.match(/<body[\s\S]*?>([\s\S]*)<\/body>/i);
    const body = bodyMatch ? bodyMatch[1]! : html;
    const mainMatch = body.match(
      /class="[^"]*(?:eventDetail|EventDetail|field-item|fr-view|cl-summary|body-content)[^"]*"[^>]*>([\s\S]*?)<\/(?:div|section|article)>/i,
    );
    const searchArea = mainMatch ? mainMatch[1]! : body;
    const imgMatches = [
      ...searchArea.matchAll(/<img[^>]+src="([^"]*\/ImageRepository\/Document[^"]*)"/gi),
    ];
    for (const m of imgMatches) {
      const src = m[1]!;
      if (src.includes("logo") || src.includes("icon") || src.includes("banner")) continue;
      return src.startsWith("http") ? src : `${BASE_URL}${src}`;
    }
  } catch {
  }
  return null;
}

export interface VillageEvent {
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

export async function fetchVillageEvents(
  timeoutMs = VILLAGE_FETCH_TIMEOUT_MS,
): Promise<VillageEvent[]> {
  let xml: string;
  try {
    xml = await get(RSS_URL, timeoutMs);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to fetch village RSS feed: ${msg}`);
  }

  let itemMatches: RegExpMatchArray[];
  try {
    itemMatches = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)];
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to parse village RSS feed: ${msg}`);
  }

  if (itemMatches.length === 0 && xml.trim().length > 0 && !xml.includes("<rss") && !xml.includes("<feed")) {
    throw new Error("Village RSS feed returned an unrecognised response (no <item> elements found)");
  }

  const results: VillageEvent[] = [];

  for (const itemMatch of itemMatches) {
    const item = itemMatch[1]!;
    const title = stripHtml(extractCdataOrText(item, "title")).replace(/\s+/g, " ");
    const link = extractCdataOrText(item, "link");
    const eidMatch = link.match(/EID=(\d+)/i);
    if (!eidMatch) continue;
    const eid = eidMatch[1]!;
    const sourceId = `villageofhempstead:EID:${eid}`;

    const rawDesc = extractCdataOrText(item, "description");
    const plainDesc = stripHtml(rawDesc);

    const eventDates = extractTag(item, "calendarEvent:EventDates");
    const eventTimes = extractTag(item, "calendarEvent:EventTimes");
    const locationRaw = extractTag(item, "calendarEvent:Location");
    const location = locationRaw.replace(/\s+/g, " ").trim() || "Village of Hempstead";

    const startDate = parseDateTime(eventDates, eventTimes);
    if (!startDate || isNaN(startDate.getTime())) continue;

    const endDate = parseEndDateTime(eventDates, eventTimes);

    const category = mapCategory(title, location);

    const descLines = plainDesc.split("\n").filter((l) => {
      const low = l.toLowerCase();
      return (
        !low.startsWith("event date:") &&
        !low.startsWith("event time:") &&
        !low.startsWith("location:")
      );
    });
    const description = descLines.join("\n").trim() || title;

    const imageUrl = await scrapeFlyer(eid, timeoutMs);

    results.push({
      title,
      description,
      category,
      organization: "Village of Hempstead",
      location,
      startDate,
      endDate,
      imageUrl,
      sourceId,
    });
  }

  return results;
}
