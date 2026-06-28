export interface OfficialSource {
  label: string;
  url: string;
  viewLabel: string;
}

export function getOfficialSource(sourceId?: string | null): OfficialSource | null {
  if (!sourceId) return null;
  if (sourceId.startsWith("villageofhempstead:")) {
    const eidMatch = sourceId.match(/EID:(\d+)/);
    const url = eidMatch
      ? `https://www.villageofhempstead.org/Calendar.aspx?EID=${eidMatch[1]}`
      : "https://www.villageofhempstead.org";
    return { label: "Village of Hempstead", url, viewLabel: "View on villageofhempstead.org" };
  }
  if (sourceId.startsWith("hempsteadlibrary:")) {
    const libcalMatch = sourceId.match(/hempsteadlibrary:LIBCAL:(\d+)/);
    const url = libcalMatch
      ? `https://hempsteadlibrary.libcal.com/event/${libcalMatch[1]}`
      : "https://www.hempsteadlibrary.org";
    return { label: "Hempstead Library", url, viewLabel: "View on hempsteadlibrary.libcal.com" };
  }
  if (sourceId.startsWith("hps:")) {
    return {
      label: "Hempstead Public Schools",
      url: "https://www.hempsteadschools.org/calendar/district-calendar",
      viewLabel: "View on hempsteadschools.org",
    };
  }
  if (sourceId.startsWith("athletics-game-")) {
    return {
      label: "HHS Athletics",
      url: "https://hempsteadathletics.digitalsports.com/pages/schedule/schedule.php",
      viewLabel: "View schedule on digitalsports.com",
    };
  }
  return null;
}

export interface AthleticsInfo {
  sport: string;
  opponent: string;
  isHome: boolean;
}

export function parseAthleticsTitle(title: string): AthleticsInfo | null {
  const match = title.match(/^(.+?):\s*Hempstead vs\.\s*(.+?)\s*\((Home|Away)\)$/i);
  if (!match) return null;
  return {
    sport: match[1]!.trim(),
    opponent: match[2]!.trim(),
    isHome: match[3]!.toLowerCase() === "home",
  };
}

export function sportEmoji(sport: string): string {
  const s = sport.toLowerCase();
  if (s.includes("soccer")) return "⚽";
  if (s.includes("basketball")) return "🏀";
  if (s.includes("baseball")) return "⚾";
  if (s.includes("softball")) return "🥎";
  if (s.includes("football")) return "🏈";
  if (s.includes("volleyball")) return "🏐";
  if (s.includes("lacrosse")) return "🥍";
  if (s.includes("tennis")) return "🎾";
  if (s.includes("track") || s.includes("cross country")) return "🏃";
  if (s.includes("swim")) return "🏊";
  if (s.includes("wrestl")) return "🤼";
  return "🏅";
}
