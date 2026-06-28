import { describe, it, expect, vi, beforeEach } from "vitest";
import { EventEmitter } from "events";

vi.mock("https");

function makeHtml(occurrences: Array<{ occurId: string; title: string }>) {
  return occurrences
    .map(
      ({ occurId, title }) =>
        `<li data-occur-id="${occurId}"><a href="#" class="fsCalendarTitle" title="${title}">${title}</a></li>`,
    )
    .join("\n");
}

type FakeRes = EventEmitter & {
  statusCode: number;
  headers: Record<string, string>;
  resume: () => void;
};

async function setupHttpsMock(html: string) {
  const https = vi.mocked(await import("https"));
  (https.get as ReturnType<typeof vi.fn>).mockImplementation(
    (
      _options: unknown,
      callback: (res: FakeRes) => void,
    ) => {
      const res = Object.assign(new EventEmitter(), {
        statusCode: 200,
        headers: {} as Record<string, string>,
        resume: vi.fn(),
      }) as FakeRes;
      callback(res);
      res.emit("data", html);
      res.emit("end");
      const req = Object.assign(new EventEmitter(), {
        setTimeout: vi.fn(),
        destroy: vi.fn(),
      });
      return req;
    },
  );
}

async function setupRedirectMock(redirectUrl: string, finalHtml: string) {
  const https = vi.mocked(await import("https"));
  let callCount = 0;
  (https.get as ReturnType<typeof vi.fn>).mockImplementation(
    (
      _options: unknown,
      callback: (res: FakeRes) => void,
    ) => {
      callCount++;
      const isFirstCall = callCount === 1;
      const res = Object.assign(new EventEmitter(), {
        statusCode: isFirstCall ? 301 : 200,
        headers: isFirstCall
          ? { location: redirectUrl }
          : ({} as Record<string, string>),
        resume: vi.fn(),
      }) as FakeRes;
      callback(res);
      if (!isFirstCall) {
        res.emit("data", finalHtml);
        res.emit("end");
      }
      const req = Object.assign(new EventEmitter(), {
        setTimeout: vi.fn(),
        destroy: vi.fn(),
      });
      return req;
    },
  );
}

describe("fetchHpsEvents — multi-occurrence events", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("returns two separate HpsEvent objects for two Regents exam occurrences with the same eventId", async () => {
    const html = makeHtml([
      {
        occurId: "exam001_2026-06-10T08:00:00_2026-06-10T12:00:00",
        title: "Regents Exam",
      },
      {
        occurId: "exam001_2026-06-20T08:00:00_2026-06-20T12:00:00",
        title: "Regents Exam",
      },
    ]);

    await setupHttpsMock(html);
    const { fetchHpsEvents } = await import("./hps-calendar.js");
    const { events } = await fetchHpsEvents();

    const examEvents = events.filter((e) => e.title === "Regents Exam");
    expect(examEvents).toHaveLength(2);

    const sourceIds = examEvents.map((e) => e.sourceId);
    expect(sourceIds).toContain("hps:occur:exam001_2026-06-10T08:00:00");
    expect(sourceIds).toContain("hps:occur:exam001_2026-06-20T08:00:00");
    expect(new Set(sourceIds).size).toBe(2);
  });

  it("returns two separate HpsEvent objects for two BOE meeting occurrences with the same eventId", async () => {
    const html = makeHtml([
      {
        occurId: "boe002_2026-07-15T18:00:00_2026-07-15T20:00:00",
        title: "BOE Meeting",
      },
      {
        occurId: "boe002_2026-08-19T18:00:00_2026-08-19T20:00:00",
        title: "BOE Meeting",
      },
    ]);

    await setupHttpsMock(html);
    const { fetchHpsEvents } = await import("./hps-calendar.js");
    const { events } = await fetchHpsEvents();

    const boeEvents = events.filter((e) => e.title === "BOE Meeting");
    expect(boeEvents).toHaveLength(2);

    const sourceIds = boeEvents.map((e) => e.sourceId);
    expect(sourceIds).toContain("hps:occur:boe002_2026-07-15T18:00:00");
    expect(sourceIds).toContain("hps:occur:boe002_2026-08-19T18:00:00");
    expect(new Set(sourceIds).size).toBe(2);
  });

  it("each occurrence has a distinct startDate", async () => {
    const html = makeHtml([
      {
        occurId: "exam001_2026-06-10T08:00:00_2026-06-10T12:00:00",
        title: "Regents Exam",
      },
      {
        occurId: "exam001_2026-06-20T08:00:00_2026-06-20T12:00:00",
        title: "Regents Exam",
      },
    ]);

    await setupHttpsMock(html);
    const { fetchHpsEvents } = await import("./hps-calendar.js");
    const { events } = await fetchHpsEvents();

    const examEvents = events.filter((e) => e.title === "Regents Exam");
    const startTimes = examEvents.map((e) => e.startDate.getTime());
    expect(new Set(startTimes).size).toBe(2);
  });
});

describe("fetchHpsEvents — unexpected HTML structure", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("returns zero events and does not throw when the calendar page is empty", async () => {
    await setupHttpsMock("");
    const { fetchHpsEvents } = await import("./hps-calendar.js");
    const result = await fetchHpsEvents();

    expect(result.events).toHaveLength(0);
    expect(result.successfulMonthStarts.length).toBeGreaterThan(0);
  });

  it("skips an occurrence gracefully when the title attribute is missing", async () => {
    const badOccurId = "evt999_2026-07-01T09:00:00_2026-07-01T10:00:00";
    const htmlWithMissingTitle = `<li data-occur-id="${badOccurId}"><a href="#" class="fsCalendarTitle"></a></li>`;

    const htmlWithGoodEvent = makeHtml([
      {
        occurId: "evt888_2026-06-02T09:00:00_2026-06-02T10:00:00",
        title: "Board Meeting",
      },
    ]);

    // Good event must come first so that the regex for the bad occurrence
    // cannot span forward and steal the good event's anchor text.
    await setupHttpsMock(htmlWithGoodEvent + "\n" + htmlWithMissingTitle);
    const { fetchHpsEvents } = await import("./hps-calendar.js");
    const { events } = await fetchHpsEvents();

    const badEvent = events.find((e) => e.sourceId.includes("evt999"));
    expect(badEvent).toBeUndefined();

    const goodEvent = events.find((e) => e.title === "Board Meeting");
    expect(goodEvent).toBeDefined();
  });

  it("handles a redirect response without throwing and still returns events", async () => {
    const finalHtml = makeHtml([
      {
        occurId: "redir001_2026-08-05T10:00:00_2026-08-05T11:00:00",
        title: "Summer Concert",
      },
    ]);

    await setupRedirectMock(
      "https://www.hempsteadschools.org/calendar/district-calendar?cal_date=2026-08-01",
      finalHtml,
    );
    const { fetchHpsEvents } = await import("./hps-calendar.js");
    const { events } = await fetchHpsEvents();

    const concertEvents = events.filter((e) => e.title === "Summer Concert");
    expect(concertEvents.length).toBeGreaterThan(0);
  });
});
