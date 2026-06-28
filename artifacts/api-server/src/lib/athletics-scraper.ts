import * as https from "https";
import * as http from "http";

const SCHEDULE_URL =
  "https://hempsteadathletics.digitalsports.com/pages/schedule/schedule.php";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

export interface UpcomingGame {
  sport: string;
  opponent: string;
  isHome: boolean;
  location: string;
  gameDate: Date;
  sourceId: string;
}

export interface CompletedGame {
  sport: string;
  opponent: string;
  isHome: boolean;
  homeScore: number;
  awayScore: number;
  result: "win" | "loss" | "tie";
  gameDate: Date;
  sourceId: string;
}

function get(url: string, redirectCount = 0): Promise<string> {
  if (redirectCount > 5) return Promise.reject(new Error("Too many redirects"));
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const lib = parsed.protocol === "https:" ? https : http;
    const req = (lib as typeof https).get(
      {
        hostname: parsed.hostname,
        path: parsed.pathname + parsed.search,
        headers: {
          "User-Agent": UA,
          Accept: "text/html,*/*",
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
    req.setTimeout(15000, () => {
      req.destroy();
      reject(new Error("Request timed out"));
    });
  });
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseGameDate(dateStr: string, timeStr?: string): Date | null {
  const cleaned = dateStr.replace(/\s+/g, " ").trim();
  if (!cleaned) return null;
  try {
    const full = timeStr ? `${cleaned} ${timeStr.trim()}` : cleaned;
    const d = new Date(full);
    if (!isNaN(d.getTime())) return d;
    const d2 = new Date(cleaned);
    return isNaN(d2.getTime()) ? null : d2;
  } catch {
    return null;
  }
}

function normalizeSport(raw: string): string {
  const s = raw.toLowerCase().trim();
  if (s.includes("football")) return "Football";
  if (s.includes("basketball")) return "Basketball";
  if (s.includes("soccer")) return "Soccer";
  if (s.includes("baseball")) return "Baseball";
  if (s.includes("softball")) return "Softball";
  if (s.includes("track")) return "Track & Field";
  if (s.includes("tennis")) return "Tennis";
  if (s.includes("volleyball")) return "Volleyball";
  if (s.includes("lacrosse")) return "Lacrosse";
  if (s.includes("cross country")) return "Cross Country";
  if (s.includes("swimming")) return "Swimming";
  if (s.includes("wrestling")) return "Wrestling";
  if (s.includes("golf")) return "Golf";
  return raw.trim() || "Athletics";
}

function determineResult(
  hScore: number,
  aScore: number,
  isHome: boolean,
): "win" | "loss" | "tie" {
  const ourScore = isHome ? hScore : aScore;
  const theirScore = isHome ? aScore : hScore;
  if (ourScore > theirScore) return "win";
  if (ourScore < theirScore) return "loss";
  return "tie";
}

function cleanSegment(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Generates a stable, deterministic sourceId from immutable game attributes.
 * Uses ISO date+time (to minute precision) + home/away so that two games
 * on the same day against the same opponent are distinguished, and re-parses
 * on subsequent syncs produce the same ID regardless of row order.
 */
function generateSourceId(
  sport: string,
  opponent: string,
  date: Date,
  isHome: boolean,
): string {
  const dtStr = date.toISOString().slice(0, 16).replace("T", "-").replace(":", "-");
  return `athletics-game-${cleanSegment(sport)}-${cleanSegment(opponent)}-${dtStr}-${isHome ? "h" : "a"}`;
}

async function fetchWithRetry(url: string, retries = 1): Promise<string> {
  try {
    return await get(url);
  } catch (err) {
    if (retries > 0) {
      const delay = 5000;
      await new Promise((resolve) => setTimeout(resolve, delay));
      return fetchWithRetry(url, retries - 1);
    }
    throw err;
  }
}

export async function scrapeAthleticsSchedule(): Promise<{
  upcoming: UpcomingGame[];
  completed: CompletedGame[];
}> {
  let html: string;
  html = await fetchWithRetry(SCHEDULE_URL);

  const upcoming: UpcomingGame[] = [];
  const completed: CompletedGame[] = [];

  const tableMatch = html.match(/<table[^>]*>([\s\S]*?)<\/table>/gi);
  if (!tableMatch) {
    return parseListFormat(html);
  }

  for (const table of tableMatch) {
    const headerMatch = table.match(/<th[^>]*>([\s\S]*?)<\/th>/gi);
    if (!headerMatch || headerMatch.length < 3) continue;

    const headers = headerMatch.map((h) => stripHtml(h).toLowerCase());
    const hasDateCol = headers.some((h) => h.includes("date") || h.includes("day"));
    const hasOpponentCol = headers.some((h) => h.includes("opponent") || h.includes("vs") || h.includes("team"));
    if (!hasDateCol && !hasOpponentCol) continue;

    const dateIdx = headers.findIndex((h) => h.includes("date") || h.includes("day"));
    const opponentIdx = headers.findIndex((h) => h.includes("opponent") || h.includes("vs") || h.includes("team"));
    const timeIdx = headers.findIndex((h) => h.includes("time"));
    const locationIdx = headers.findIndex((h) => h.includes("location") || h.includes("site") || h.includes("place"));
    const scoreIdx = headers.findIndex((h) => h.includes("score") || h.includes("result"));
    const sportIdx = headers.findIndex((h) => h.includes("sport") || h.includes("activity"));
    const homeAwayIdx = headers.findIndex((h) => h.includes("h/a") || h.includes("home") || h.includes("away") || h.includes("site"));

    const sportFromContext = extractSportFromContext(table, html);

    const rows = [...table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
    for (const row of rows) {
      const cells = [...row[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(
        (c) => stripHtml(c[1]),
      );
      if (cells.length < 2) continue;

      const dateStr = dateIdx >= 0 && dateIdx < cells.length ? cells[dateIdx]! : "";
      const timeStr = timeIdx >= 0 && timeIdx < cells.length ? cells[timeIdx] : "";
      const opponentRaw = opponentIdx >= 0 && opponentIdx < cells.length ? cells[opponentIdx]! : cells[1] ?? "";
      const locationRaw = locationIdx >= 0 && locationIdx < cells.length ? cells[locationIdx] : "Hempstead High School";
      const scoreRaw = scoreIdx >= 0 && scoreIdx < cells.length ? cells[scoreIdx] : "";
      const sportRaw = sportIdx >= 0 && sportIdx < cells.length ? cells[sportIdx] : sportFromContext;
      const homeAwayRaw = homeAwayIdx >= 0 && homeAwayIdx < cells.length ? cells[homeAwayIdx] : "";

      if (!opponentRaw || opponentRaw.length < 2) continue;

      const gameDate = parseGameDate(dateStr, timeStr ?? "");
      if (!gameDate) continue;

      const sport = normalizeSport(sportRaw ?? "");
      const opponent = opponentRaw.replace(/^(vs\.?\s*|@\s*)/i, "").trim();
      const isHome = !homeAwayRaw.toLowerCase().includes("away") && !opponentRaw.startsWith("@");

      const scoreMatch = (scoreRaw ?? "").match(/(\d+)\s*[-–]\s*(\d+)/);
      if (scoreMatch) {
        const s1 = parseInt(scoreMatch[1]!, 10);
        const s2 = parseInt(scoreMatch[2]!, 10);
        const homeScore = isHome ? s1 : s2;
        const awayScore = isHome ? s2 : s1;
        const result = determineResult(homeScore, awayScore, isHome);
        const sourceId = generateSourceId(sport, opponent, gameDate, isHome);
        completed.push({ sport, opponent, isHome, homeScore, awayScore, result, gameDate, sourceId });
      } else {
        const now = new Date();
        if (gameDate > now) {
          const sourceId = generateSourceId(sport, opponent, gameDate, isHome);
          upcoming.push({ sport, opponent, isHome, location: locationRaw || "Hempstead High School", gameDate, sourceId });
        }
      }
    }
  }

  if (upcoming.length === 0 && completed.length === 0) {
    return parseListFormat(html);
  }

  return { upcoming, completed };
}

function extractSportFromContext(table: string, fullHtml: string): string {
  const headingMatch = fullHtml.match(/<h[1-4][^>]*>\s*([\w\s&]+(?:ball|soccer|tennis|track|swim|lacrosse|wrestling|golf|volleyball|country)[\w\s]*)\s*<\/h[1-4]>/i);
  if (headingMatch) return headingMatch[1]!.trim();

  const captionMatch = table.match(/<caption[^>]*>([\s\S]*?)<\/caption>/i);
  if (captionMatch) return stripHtml(captionMatch[1]!);

  return "Athletics";
}

function parseListFormat(html: string): { upcoming: UpcomingGame[]; completed: CompletedGame[] } {
  const upcoming: UpcomingGame[] = [];
  const completed: CompletedGame[] = [];

  const gamePattern = /(\w[\w\s]+?)\s+(?:vs\.?|@)\s+([\w\s]+?)\s+(\d{1,2}\/\d{1,2}\/\d{2,4})/gi;
  let match: RegExpExecArray | null;

  while ((match = gamePattern.exec(html)) !== null) {
    const sport = normalizeSport(match[1]!);
    const opponent = match[2]!.trim();
    const dateStr = match[3]!;
    const gameDate = parseGameDate(dateStr);
    if (!gameDate) continue;

    const isHome = !match[0].includes("@");
    const sourceId = generateSourceId(sport, opponent, gameDate, isHome);
    const now = new Date();
    if (gameDate > now) {
      upcoming.push({ sport, opponent, isHome, location: "Hempstead High School", gameDate, sourceId });
    }
  }

  return { upcoming, completed };
}
