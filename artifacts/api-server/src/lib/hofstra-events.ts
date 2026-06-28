import * as https from "https";

const LOCALIST_API = "https://events.hofstra.edu/api/2/events";
const LOCALIST_RSS = "https://events.hofstra.edu/calendar.xml";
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
          Accept: "application/json, application/xml, */*",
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

function mapHofstraCategory(title: string, description: string): string {
  const t = (title + " " + description).toLowerCase();
  if (t.includes("music") || t.includes("concert") || t.includes("recital") || t.includes("performance")) return "Music";
  if (t.includes("sport") || t.includes("athletic") || t.includes("game") || t.includes("match")) return "Sports";
  if (t.includes("health") || t.includes("wellness") || t.includes("medical")) return "Health";
  if (t.includes("career") || t.includes("job") || t.includes("employment")) return "Business";
  if (t.includes("festival") || t.includes("fair") || t.includes("celebration")) return "Festival";
  if (t.includes("art") || t.includes("exhibit") || t.includes("gallery") || t.includes("theatre")) return "Arts";
  if (t.includes("lecture") || t.includes("seminar") || t.includes("conference") || t.includes("symposium")) return "Education";
  return "Education";
}

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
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

interface LocalistEvent {
  event: {
    id: number;
    title: string;
    description_text?: string;
    description?: string;
    location_name?: string;
    room_number?: string;
    event_instances?: Array<{
      event_instance: {
        start: string;
        end?: string;
      };
    }>;
    photo_url?: string;
    url?: string;
    urlname?: string;
  };
}

interface LocalistResponse {
  events?: LocalistEvent[];
}

async function tryLocalistApi(): Promise<CollegeEvent[] | null> {
  const url = `${LOCALIST_API}?days=90&pp=100`;
  let body: string;
  try {
    body = await get(url);
  } catch {
    return null;
  }

  let data: LocalistResponse;
  try {
    data = JSON.parse(body) as LocalistResponse;
  } catch {
    return null;
  }

  const eventsArr = data.events;
  if (!eventsArr || !Array.isArray(eventsArr) || eventsArr.length === 0) {
    return null;
  }

  const results: CollegeEvent[] = [];

  for (const wrapper of eventsArr) {
    const evt = wrapper.event;
    if (!evt) continue;

    const title = (evt.title || "").trim();
    if (!title) continue;

    const instances = evt.event_instances;
    if (!instances || instances.length === 0) continue;

    const firstInstance = instances[0]!.event_instance;
    const startDate = firstInstance.start ? new Date(firstInstance.start) : null;
    if (!startDate || isNaN(startDate.getTime())) continue;

    let endDate: Date | null = null;
    if (firstInstance.end) {
      const d = new Date(firstInstance.end);
      if (!isNaN(d.getTime())) endDate = d;
    }

    const rawDesc = evt.description_text || evt.description || "";
    const description = stripHtml(rawDesc).trim() || title;

    const locationParts = [evt.location_name, evt.room_number].filter(Boolean);
    const location = locationParts.join(", ") || "Hofstra University";

    const imageUrl = evt.photo_url || null;

    const sourceId = `hofstra:EVENT:${evt.id}`;
    const sourceUrl = evt.url || `https://events.hofstra.edu/event/${evt.urlname || evt.id}`;

    const category = mapHofstraCategory(title, description);

    results.push({
      title,
      description,
      category,
      organization: "Hofstra University",
      location,
      startDate,
      endDate,
      imageUrl,
      sourceId,
      sourceUrl,
    });
  }

  return results.length > 0 ? results : null;
}

async function tryLocalistRss(): Promise<CollegeEvent[] | null> {
  let xml: string;
  try {
    xml = await get(LOCALIST_RSS);
  } catch {
    return null;
  }

  if (!xml.includes("<item>") && !xml.includes("<item ")) return null;

  const itemMatches = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)];
  if (itemMatches.length === 0) return null;

  const results: CollegeEvent[] = [];

  for (const itemMatch of itemMatches) {
    const item = itemMatch[1]!;
    const title = stripHtml(extractTag(item, "title")).replace(/\s+/g, " ").trim();
    if (!title) continue;

    const link = extractTag(item, "link") || extractTag(item, "guid");
    const idMatch = link.match(/\/(\d+)\/?$/) || link.match(/\?p=(\d+)/) || link.match(/[?&]id=(\d+)/);
    const eventId = idMatch ? idMatch[1]! : slugify(title);
    const sourceId = `hofstra:EVENT:${eventId}`;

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
    const description = stripHtml(rawDesc).trim() || title;
    const locationRaw = extractTag(item, "ev:location") || extractTag(item, "location") || "";
    const location = stripHtml(locationRaw).trim() || "Hofstra University";
    const category = mapHofstraCategory(title, description);

    const imageUrl = extractTag(item, "media:content") || null;

    results.push({
      title,
      description,
      category,
      organization: "Hofstra University",
      location,
      startDate,
      endDate,
      imageUrl,
      sourceId,
      sourceUrl: link || null,
    });
  }

  return results.length > 0 ? results : null;
}

export async function fetchHofstraEvents(): Promise<CollegeEvent[]> {
  const apiResults = await tryLocalistApi();
  if (apiResults && apiResults.length > 0) return apiResults;

  const rssResults = await tryLocalistRss();
  if (rssResults && rssResults.length > 0) return rssResults;

  return [];
}
