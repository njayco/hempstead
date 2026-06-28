import { Router, type IRouter } from "express";

const router: IRouter = Router();

const LAT = 40.7062;
const LON = -73.6187;

type WmoEntry = { label: string; emoji: string };

const WMO_CODES: Record<number, WmoEntry> = {
  0:  { label: "Clear",                      emoji: "☀️"  },
  1:  { label: "Mainly Clear",               emoji: "🌤️" },
  2:  { label: "Partly Cloudy",              emoji: "⛅"  },
  3:  { label: "Overcast",                   emoji: "☁️"  },
  45: { label: "Foggy",                      emoji: "🌫️" },
  48: { label: "Icy Fog",                    emoji: "🌫️" },
  51: { label: "Light Drizzle",              emoji: "🌦️" },
  53: { label: "Drizzle",                    emoji: "🌦️" },
  55: { label: "Heavy Drizzle",              emoji: "🌧️" },
  61: { label: "Light Rain",                 emoji: "🌧️" },
  63: { label: "Rain",                       emoji: "🌧️" },
  65: { label: "Heavy Rain",                 emoji: "🌧️" },
  71: { label: "Light Snow",                 emoji: "🌨️" },
  73: { label: "Snow",                       emoji: "🌨️" },
  75: { label: "Heavy Snow",                 emoji: "❄️"  },
  77: { label: "Snow Grains",                emoji: "🌨️" },
  80: { label: "Light Showers",              emoji: "🌦️" },
  81: { label: "Showers",                    emoji: "🌦️" },
  82: { label: "Heavy Showers",              emoji: "🌧️" },
  85: { label: "Snow Showers",               emoji: "🌨️" },
  86: { label: "Heavy Snow Showers",         emoji: "❄️"  },
  95: { label: "Thunderstorm",               emoji: "⛈️" },
  96: { label: "Thunderstorm w/ Hail",       emoji: "⛈️" },
  99: { label: "Thunderstorm w/ Heavy Hail", emoji: "⛈️" },
};

function decodeWmo(code: number): WmoEntry {
  return WMO_CODES[code] ?? { label: "Unknown", emoji: "🌡️" };
}

type WeatherAlert = {
  event: string;
  severity: string;
  headline: string;
};

type ForecastDay = {
  date: string;
  weathercode: number;
  label: string;
  emoji: string;
  tempMax: number;
  tempMin: number;
  precipitationChance: number;
};

type WeatherResponse = {
  current: {
    temperature: number;
    weathercode: number;
    label: string;
    emoji: string;
  };
  forecast: ForecastDay[];
  alerts: WeatherAlert[];
  cachedAt: number;
  isStale: boolean;
};

type CachedWeather = {
  data: Omit<WeatherResponse, "cachedAt" | "isStale">;
  fetchedAt: number;
};

const CACHE_TTL_MS = 15 * 60 * 1000;
let cache: CachedWeather | null = null;
let lastGoodCache: CachedWeather | null = null;

async function fetchWeather(): Promise<WeatherResponse> {
  const now = Date.now();

  if (cache && now - cache.fetchedAt < CACHE_TTL_MS) {
    return { ...cache.data, cachedAt: cache.fetchedAt, isStale: false };
  }

  try {
    const [meteoRes, nwsRes] = await Promise.allSettled([
      fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}` +
          `&current_weather=true` +
          `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weathercode` +
          `&temperature_unit=fahrenheit` +
          `&wind_speed_unit=mph` +
          `&timezone=America%2FNew_York` +
          `&forecast_days=7`
      ),
      fetch(`https://api.weather.gov/alerts/active?point=${LAT},${LON}`, {
        headers: { "User-Agent": "Hempstead.co Community App (contact@hempstead.co)" },
      }),
    ]);

    if (meteoRes.status === "rejected") {
      throw new Error("Failed to fetch weather data");
    }

    if (!meteoRes.value.ok) {
      throw new Error(`Open-Meteo returned ${meteoRes.value.status}`);
    }

    const meteo = (await meteoRes.value.json()) as {
      current_weather: { temperature: number; weathercode: number };
      daily: {
        time: string[];
        temperature_2m_max: number[];
        temperature_2m_min: number[];
        precipitation_probability_max: number[];
        weathercode: number[];
      };
    };

    const cw = meteo.current_weather;
    const currentWmo = decodeWmo(cw.weathercode);

    const forecast: ForecastDay[] = meteo.daily.time.map((date, i) => {
      const code = meteo.daily.weathercode[i];
      const wmo = decodeWmo(code);
      return {
        date,
        weathercode: code,
        label: wmo.label,
        emoji: wmo.emoji,
        tempMax: Math.round(meteo.daily.temperature_2m_max[i]),
        tempMin: Math.round(meteo.daily.temperature_2m_min[i]),
        precipitationChance: meteo.daily.precipitation_probability_max[i] ?? 0,
      };
    });

    const alerts: WeatherAlert[] = [];
    if (nwsRes.status === "fulfilled" && nwsRes.value.ok) {
      const nwsData = (await nwsRes.value.json()) as {
        features: Array<{
          properties: {
            event: string;
            severity: string;
            headline: string;
            status: string;
            messageType: string;
          };
        }>;
      };
      for (const f of nwsData.features ?? []) {
        const p = f.properties;
        if (p.status === "Actual" && p.messageType !== "Cancel") {
          alerts.push({
            event: p.event,
            severity: p.severity,
            headline: p.headline,
          });
        }
      }
    }

    const data = {
      current: {
        temperature: Math.round(cw.temperature),
        weathercode: cw.weathercode,
        label: currentWmo.label,
        emoji: currentWmo.emoji,
      },
      forecast,
      alerts,
    };

    cache = { data, fetchedAt: now };
    lastGoodCache = cache;
    return { ...data, cachedAt: now, isStale: false };
  } catch (err) {
    if (lastGoodCache) {
      console.warn("[weather] upstream fetch failed, serving stale cache:", err);
      return { ...lastGoodCache.data, cachedAt: lastGoodCache.fetchedAt, isStale: true };
    }
    throw err;
  }
}

router.get("/weather", async (_req, res) => {
  try {
    const data = await fetchWeather();
    res.set("Cache-Control", "public, max-age=900, stale-while-revalidate=1800");
    res.json(data);
  } catch (err) {
    console.error("[weather] fetch error:", err);
    res.status(502).json({ error: "Unable to fetch weather data" });
  }
});

export function startWeatherRefreshScheduler(): void {
  const INTERVAL_MS = 15 * 60 * 1000;

  fetchWeather().catch((err) =>
    console.warn("[weather] initial pre-warm failed:", err)
  );

  setInterval(() => {
    fetchWeather().catch((err) =>
      console.warn("[weather] scheduled refresh failed:", err)
    );
  }, INTERVAL_MS);

  console.info("[weather] scheduler started — refreshing every 15 min");
}

export default router;
