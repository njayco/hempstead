import { describe, it, expect } from "vitest";
import { getOfficialSource } from "./events";

describe("getOfficialSource", () => {
  describe("null / missing sourceId", () => {
    it("returns null when sourceId is undefined", () => {
      expect(getOfficialSource(undefined)).toBeNull();
    });

    it("returns null when sourceId is null", () => {
      expect(getOfficialSource(null)).toBeNull();
    });

    it("returns null when sourceId is an empty string", () => {
      expect(getOfficialSource("")).toBeNull();
    });

    it("returns null for an unrecognised prefix", () => {
      expect(getOfficialSource("unknown:12345")).toBeNull();
    });
  });

  describe("villageofhempstead prefix", () => {
    it("builds the calendar deep-link when EID is present", () => {
      const result = getOfficialSource("villageofhempstead:EID:4567");
      expect(result).not.toBeNull();
      expect(result!.url).toBe(
        "https://www.villageofhempstead.org/Calendar.aspx?EID=4567"
      );
      expect(result!.label).toBe("Village of Hempstead");
    });

    it("falls back to the root domain when no EID is present", () => {
      const result = getOfficialSource("villageofhempstead:some-other-format");
      expect(result).not.toBeNull();
      expect(result!.url).toBe("https://www.villageofhempstead.org");
    });

    it("uses the correct viewLabel", () => {
      const result = getOfficialSource("villageofhempstead:EID:1");
      expect(result!.viewLabel).toBe("View on villageofhempstead.org");
    });
  });

  describe("hempsteadlibrary prefix", () => {
    it("builds the LibCal deep-link when LIBCAL id is present", () => {
      const result = getOfficialSource("hempsteadlibrary:LIBCAL:98765");
      expect(result).not.toBeNull();
      expect(result!.url).toBe(
        "https://hempsteadlibrary.libcal.com/event/98765"
      );
      expect(result!.label).toBe("Hempstead Library");
    });

    it("falls back to the root library domain when no LIBCAL segment is present", () => {
      const result = getOfficialSource("hempsteadlibrary:something-else");
      expect(result).not.toBeNull();
      expect(result!.url).toBe("https://www.hempsteadlibrary.org");
    });

    it("uses the correct viewLabel", () => {
      const result = getOfficialSource("hempsteadlibrary:LIBCAL:1");
      expect(result!.viewLabel).toBe("View on hempsteadlibrary.libcal.com");
    });
  });

  describe("hps (school) prefix", () => {
    it("returns the district calendar URL", () => {
      const result = getOfficialSource("hps:event:42");
      expect(result).not.toBeNull();
      expect(result!.url).toBe(
        "https://www.hempsteadschools.org/calendar/district-calendar"
      );
      expect(result!.label).toBe("Hempstead Public Schools");
    });

    it("uses the correct viewLabel", () => {
      const result = getOfficialSource("hps:anything");
      expect(result!.viewLabel).toBe("View on hempsteadschools.org");
    });
  });

  describe("athletics-game- prefix", () => {
    it("returns the athletics schedule URL", () => {
      const result = getOfficialSource("athletics-game-soccer-001");
      expect(result).not.toBeNull();
      expect(result!.url).toBe(
        "https://hempsteadathletics.digitalsports.com/pages/schedule/schedule.php"
      );
      expect(result!.label).toBe("HHS Athletics");
    });

    it("uses the correct viewLabel", () => {
      const result = getOfficialSource("athletics-game-basketball-2026");
      expect(result!.viewLabel).toBe("View schedule on digitalsports.com");
    });

    it("matches any athletics-game- sourceId regardless of sport suffix", () => {
      const sports = [
        "athletics-game-volleyball-99",
        "athletics-game-baseball-season",
        "athletics-game-",
      ];
      for (const sourceId of sports) {
        const result = getOfficialSource(sourceId);
        expect(result).not.toBeNull();
        expect(result!.label).toBe("HHS Athletics");
      }
    });
  });
});
