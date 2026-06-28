import * as https from "https";

const HPS_BASE = "https://www.hempsteadschools.org";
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
        headers: { "User-Agent": UA, Accept: "text/html,*/*" },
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

function buildMonthDates(): string[] {
  const dates: string[] = [];
  const now = new Date();
  // Start 2 months in the past so that recently-orphaned past occurrences
  // (events the district has since removed) fall inside the scrape window
  // and can be pruned. Go forward 4 months for a 7-month rolling window.
  // Events older than the look-back boundary are never scraped or deleted.
  for (let i = -2; i <= 4; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    dates.push(`${yyyy}-${mm}-01`);
  }
  return dates;
}

function mapHpsCategory(title: string): string {
  const t = title.toLowerCase();
  if (t.includes("regents") || t.includes("exam") || t.includes("test") || t.includes("psat") || t.includes("sat") || t.includes("ap ")) {
    return "Education";
  }
  if (t.includes("board of education") || t.includes(" boe ") || t.includes("boe meeting") || t.includes("trustee") || t.includes("superintendent")) {
    return "Government";
  }
  if (t.includes("graduation") || t.includes("moving up") || t.includes("moving-up") || t.includes("commencement") || t.includes("ceremony")) {
    return "Community";
  }
  if (t.includes("holiday") || t.includes("recess") || t.includes("no school") || t.includes("break") || t.includes("closed")) {
    return "Community";
  }
  if (t.includes("sport") || t.includes("game") || t.includes("tournament") || t.includes("championship") || t.includes("athletics")) {
    return "Sports";
  }
  if (t.includes("concert") || t.includes("performance") || t.includes("music") || t.includes("play") || t.includes("show")) {
    return "Music";
  }
  return "Education";
}

export interface HpsEvent {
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

interface MonthFetchResult {
  events: Map<string, HpsEvent>;
  success: boolean;
}

async function fetchMonthEvents(calDate: string): Promise<MonthFetchResult> {
  const url = `${HPS_BASE}/calendar/district-calendar?cal_date=${calDate}`;
  let html: string;
  try {
    html = await get(url);
  } catch {
    return { events: new Map(), success: false };
  }

  const events = new Map<string, HpsEvent>();

  const occurMatches = [
    ...html.matchAll(/data-occur-id="([^"]+)"/gi),
  ];

  for (const m of occurMatches) {
    const occurId = m[1]!;
    const parts = occurId.split("_");
    if (parts.length < 3) continue;

    const eventId = parts[0]!;
    const startIso = parts[1]!;
    const endIso = parts[2]!;

    const occurrenceKey = `${eventId}_${startIso}`;

    if (events.has(occurrenceKey)) continue;

    const startDate = new Date(startIso);
    if (isNaN(startDate.getTime())) continue;

    const endDate = endIso ? new Date(endIso) : null;
    const validEndDate = endDate && !isNaN(endDate.getTime()) ? endDate : null;

    const titlePattern = new RegExp(
      `data-occur-id="${occurId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*>[\\s\\S]*?<a[^>]+class="[^"]*fsCalendarTitle[^"]*"[^>]+title="([^"]*)"`,
      "i",
    );
    const titleMatch = html.match(titlePattern);

    let title = "";
    if (titleMatch && titleMatch[1]) {
      title = titleMatch[1]
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#039;/g, "'")
        .replace(/&apos;/g, "'")
        .replace(/&nbsp;/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    }

    if (!title) {
      const anchorPattern = new RegExp(
        `data-occur-id="${occurId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*>[\\s\\S]*?<a[^>]+class="[^"]*fsCalendarTitle[^"]*"[^>]*>([^<]+)<`,
        "i",
      );
      const anchorMatch = html.match(anchorPattern);
      if (anchorMatch && anchorMatch[1]) {
        title = anchorMatch[1]
          .replace(/&amp;/g, "&")
          .replace(/&nbsp;/g, " ")
          .replace(/\s+/g, " ")
          .trim();
      }
    }

    if (!title) continue;

    const sourceId = `hps:occur:${occurrenceKey}`;
    const category = mapHpsCategory(title);

    events.set(occurrenceKey, {
      title,
      description: title,
      category,
      organization: "Hempstead Public Schools",
      location: "Hempstead Public Schools",
      startDate,
      endDate: validEndDate,
      imageUrl: null,
      sourceId,
    });
  }

  return { events, success: true };
}

export interface HpsFetchResult {
  events: HpsEvent[];
  successfulMonthStarts: Date[];
}

export async function fetchHpsEvents(): Promise<HpsFetchResult> {
  const monthDates = buildMonthDates();
  const seenIds = new Set<string>();
  const allResults: HpsEvent[] = [];
  const successfulMonthStarts: Date[] = [];

  for (const calDate of monthDates) {
    const monthStart = new Date(calDate);
    const { events, success } = await fetchMonthEvents(calDate);
    if (success) {
      successfulMonthStarts.push(monthStart);
      for (const [, evt] of events) {
        if (!seenIds.has(evt.sourceId)) {
          seenIds.add(evt.sourceId);
          allResults.push(evt);
        }
      }
    }
  }

  return { events: allResults, successfulMonthStarts };
}
