import { Router, type IRouter } from "express";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const GtfsRealtimeBindings = require("gtfs-realtime-bindings");

const router: IRouter = Router();

const MTA_ALERTS_URL =
  "https://api.mta.info/Dataservice/mtagtfsfeeds/lirr%2Falerts";

const HEMPSTEAD_BRANCH_ROUTE_ID = "H";
const CACHE_TTL_MS = 2 * 60 * 1000;

type LirrAlert = {
  id: string;
  header: string;
  description: string;
  activePeriods: Array<{ start?: number; end?: number }>;
};

type CachedAlerts = {
  alerts: LirrAlert[];
  fetchedAt: number;
};

let cache: CachedAlerts | null = null;
let lastGoodCache: CachedAlerts | null = null;

function mentionsHempstead(text: string): boolean {
  return /hempstead/i.test(text);
}

function affectsHempsteadBranch(entity: {
  alert?: {
    informed_entity?: Array<{
      route_id?: string;
      stop_id?: string;
      trip?: { route_id?: string } | null;
    }> | null;
    header_text?: {
      translation?: Array<{ text?: string; language?: string }> | null;
    } | null;
    description_text?: {
      translation?: Array<{ text?: string; language?: string }> | null;
    } | null;
  } | null;
}): boolean {
  const alert = entity.alert;
  if (!alert) return false;

  const entities = alert.informed_entity ?? [];
  for (const ie of entities) {
    if (ie.route_id === HEMPSTEAD_BRANCH_ROUTE_ID) return true;
    if (ie.trip?.route_id === HEMPSTEAD_BRANCH_ROUTE_ID) return true;
  }

  const headerText = getTranslation(alert.header_text);
  const descText = getTranslation(alert.description_text);
  if (mentionsHempstead(headerText) || mentionsHempstead(descText)) return true;

  return false;
}

function getTranslation(
  field?: {
    translation?: Array<{ text?: string; language?: string }> | null;
  } | null
): string {
  if (!field?.translation) return "";
  const en = field.translation.find((t) => t.language === "en");
  return en?.text ?? field.translation[0]?.text ?? "";
}

async function fetchLirrAlerts(): Promise<LirrAlert[]> {
  const apiKey = process.env.MTA_API_KEY;
  if (!apiKey) {
    return [];
  }

  const now = Date.now();
  if (cache && now - cache.fetchedAt < CACHE_TTL_MS) {
    return cache.alerts;
  }

  try {
    const res = await fetch(MTA_ALERTS_URL, {
      headers: { "x-api-key": apiKey },
    });

    if (!res.ok) {
      throw new Error(`MTA returned ${res.status}`);
    }

    const buffer = await res.arrayBuffer();
    const feed = GtfsRealtimeBindings.transit_realtime.FeedMessage.decode(
      new Uint8Array(buffer)
    );

    const alerts: LirrAlert[] = [];
    const nowSec = Math.floor(now / 1000);

    for (const entity of feed.entity ?? []) {
      if (!entity.alert) continue;
      if (!affectsHempsteadBranch(entity)) continue;

      const periods = entity.alert.active_period ?? [];
      const isActive =
        periods.length === 0 ||
        periods.some((p: { start?: number | null; end?: number | null }) => {
          const start = p.start ?? 0;
          const end = p.end ?? Number.MAX_SAFE_INTEGER;
          return nowSec >= start && nowSec <= end;
        });

      if (!isActive) continue;

      alerts.push({
        id: entity.id ?? "",
        header: getTranslation(entity.alert.header_text),
        description: getTranslation(entity.alert.description_text),
        activePeriods: (entity.alert.active_period ?? []).map(
          (p: { start?: number | null; end?: number | null }) => ({
            start: p.start ?? undefined,
            end: p.end ?? undefined,
          })
        ),
      });
    }

    cache = { alerts, fetchedAt: now };
    lastGoodCache = cache;
    return alerts;
  } catch (err) {
    console.warn("[lirr-alerts] fetch failed:", err);
    if (lastGoodCache) {
      return lastGoodCache.alerts;
    }
    return [];
  }
}

router.get("/lirr-alerts", async (_req, res) => {
  try {
    const alerts = await fetchLirrAlerts();
    res.set("Cache-Control", "public, max-age=120, stale-while-revalidate=300");
    res.json({ alerts });
  } catch (err) {
    console.error("[lirr-alerts] error:", err);
    res.json({ alerts: [] });
  }
});

export default router;
