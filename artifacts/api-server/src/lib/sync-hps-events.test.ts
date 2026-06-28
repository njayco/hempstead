import { describe, it, expect, beforeEach, vi } from "vitest";

// ---------------------------------------------------------------------------
// Shared in-memory store and column descriptors – created before vi.mock()
// calls so the factory closures can capture them.
// ---------------------------------------------------------------------------
const { store, mockEventsTable } = vi.hoisted(() => {
  const store: Record<string, unknown>[] = [];

  const mockEventsTable = {
    sourceId: { field: "sourceId" },
    startDate: { field: "startDate" },
    endDate: { field: "endDate" },
    title: { field: "title" },
    description: { field: "description" },
    category: { field: "category" },
    organization: { field: "organization" },
    location: { field: "location" },
    status: { field: "status" },
    imageUrl: { field: "imageUrl" },
  };

  return { store, mockEventsTable };
});

// ---------------------------------------------------------------------------
// Mock drizzle-orm operators as plain predicate factories so the in-memory
// db mock can evaluate them without any real SQL engine.
// ---------------------------------------------------------------------------
vi.mock("drizzle-orm", () => ({
  eq: (col: { field: string }, val: unknown) => (row: Record<string, unknown>) =>
    row[col.field] === val,
  gte: (col: { field: string }, val: unknown) => (row: Record<string, unknown>) =>
    (row[col.field] as Date) >= (val as Date),
  lt: (col: { field: string }, val: unknown) => (row: Record<string, unknown>) =>
    (row[col.field] as Date) < (val as Date),
  like: (col: { field: string }, pattern: string) => (row: Record<string, unknown>) => {
    const regex = new RegExp("^" + pattern.replace(/%/g, ".*") + "$");
    return regex.test(String(row[col.field] ?? ""));
  },
  and:
    (...fns: Array<(row: Record<string, unknown>) => boolean>) =>
    (row: Record<string, unknown>) =>
      fns.every((f) => f(row)),
}));

// ---------------------------------------------------------------------------
// Mock @workspace/db with an in-memory implementation backed by `store`.
// ---------------------------------------------------------------------------
vi.mock("@workspace/db", () => {
  type Pred = (row: Record<string, unknown>) => boolean;
  type Col = { field: string };

  return {
    eventsTable: mockEventsTable,
    db: {
      select: (projection?: Record<string, Col>) => ({
        from: (_table: unknown) => ({
          where: (pred: Pred) => {
            const filtered = store.filter(pred);
            if (projection) {
              return Promise.resolve(
                filtered.map((row) => {
                  const result: Record<string, unknown> = {};
                  for (const [key, col] of Object.entries(projection)) {
                    result[key] = row[col.field];
                  }
                  return result;
                }),
              );
            }
            return Promise.resolve(filtered.map((row) => ({ ...row })));
          },
        }),
      }),

      update: (_table: unknown) => ({
        set: (updates: Record<string, unknown>) => ({
          where: (pred: Pred) => {
            for (let i = 0; i < store.length; i++) {
              if (pred(store[i]!)) store[i] = { ...store[i], ...updates };
            }
            return Promise.resolve();
          },
        }),
      }),

      delete: (_table: unknown) => ({
        where: (pred: Pred) => {
          const toRemove = store.filter(pred);
          for (const row of toRemove) {
            const idx = store.indexOf(row);
            if (idx !== -1) store.splice(idx, 1);
          }
          return Promise.resolve();
        },
      }),

      insert: (_table: unknown) => ({
        values: (data: Record<string, unknown>) => {
          store.push({ ...data });
          return Promise.resolve();
        },
      }),
    },
  };
});

// ---------------------------------------------------------------------------
// Mock hps-calendar so we control what fetchHpsEvents returns.
// ---------------------------------------------------------------------------
vi.mock("./hps-calendar", () => ({
  fetchHpsEvents: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Suppress logger output during tests.
// ---------------------------------------------------------------------------
vi.mock("./logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

// ---------------------------------------------------------------------------
// Imports (resolved AFTER vi.mock hoisting takes effect).
// ---------------------------------------------------------------------------
import { syncHpsEvents } from "./sync-hps-events";
import { fetchHpsEvents } from "./hps-calendar";
import type { HpsFetchResult, HpsEvent } from "./hps-calendar";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeDbRow(
  sourceId: string,
  title: string,
  startDate: Date,
): Record<string, unknown> {
  return {
    sourceId,
    title,
    description: title,
    category: "Education",
    organization: "Hempstead Public Schools",
    location: "Hempstead Public Schools",
    startDate,
    endDate: null,
    imageUrl: null,
    status: "approved",
  };
}

function toHpsEvent(row: Record<string, unknown>): HpsEvent {
  return {
    sourceId: row.sourceId as string,
    title: row.title as string,
    description: row.description as string,
    category: row.category as string,
    organization: row.organization as string,
    location: row.location as string,
    startDate: row.startDate as Date,
    endDate: row.endDate as Date | null,
    imageUrl: row.imageUrl as string | null,
  };
}

function mockFetch(result: HpsFetchResult) {
  vi.mocked(fetchHpsEvents).mockResolvedValue(result);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("syncHpsEvents", () => {
  beforeEach(() => {
    store.length = 0;
    vi.mocked(fetchHpsEvents).mockReset();
  });

  // -------------------------------------------------------------------------
  it("deletes orphaned HPS events that are absent from the scrape but within the scraped window", async () => {
    const monthStart = new Date(2026, 5, 1); // June 2026

    const rowA = makeDbRow(
      "hps:occur:111_2026-06-10_2026-06-10",
      "Event A",
      new Date("2026-06-10T00:00:00Z"),
    );
    const rowB = makeDbRow(
      "hps:occur:222_2026-06-15_2026-06-15",
      "Event B",
      new Date("2026-06-15T00:00:00Z"),
    );
    const rowC = makeDbRow(
      "hps:occur:333_2026-06-20_2026-06-20",
      "Event C",
      new Date("2026-06-20T00:00:00Z"),
    );

    store.push(rowA, rowB, rowC);

    // Scrape returns A and B but NOT C — C has been removed from the district website.
    mockFetch({
      events: [toHpsEvent(rowA), toHpsEvent(rowB)],
      successfulMonthStarts: [monthStart],
    });

    const result = await syncHpsEvents();

    expect(result.deleted).toBe(1);
    expect(result.skipped).toBe(2);
    expect(store.find((r) => r.sourceId === rowC.sourceId)).toBeUndefined();
    expect(store.find((r) => r.sourceId === rowA.sourceId)).toBeDefined();
    expect(store.find((r) => r.sourceId === rowB.sourceId)).toBeDefined();
  });

  // -------------------------------------------------------------------------
  it("does NOT delete HPS events whose startDate is more than 6 months in the past, even when absent from the scrape", async () => {
    const currentMonthStart = new Date(2026, 5, 1); // June 2026

    // Event from 8 months ago — well outside the 2-month look-back window.
    const oldRow = makeDbRow(
      "hps:occur:old_2025-10-15_2025-10-15",
      "Old Event",
      new Date("2025-10-15T00:00:00Z"),
    );

    // A current-month event that IS returned by the scrape.
    const currentRow = makeDbRow(
      "hps:occur:current_2026-06-05_2026-06-05",
      "Current Event",
      new Date("2026-06-05T00:00:00Z"),
    );

    store.push(oldRow, currentRow);

    // Only current month was scraped; the old month was never visited.
    mockFetch({
      events: [toHpsEvent(currentRow)],
      successfulMonthStarts: [currentMonthStart],
    });

    const result = await syncHpsEvents();

    // Old event must survive — its month was never scraped so it can't be pruned.
    expect(store.find((r) => r.sourceId === oldRow.sourceId)).toBeDefined();
    expect(result.deleted).toBe(0);
  });

  // -------------------------------------------------------------------------
  it("inserts new HPS events that do not yet exist in the database", async () => {
    const monthStart = new Date(2026, 5, 1);

    const newEvent: HpsEvent = {
      sourceId: "hps:occur:new_2026-06-12_2026-06-12",
      title: "New District Event",
      description: "New District Event",
      category: "Education",
      organization: "Hempstead Public Schools",
      location: "Hempstead Public Schools",
      startDate: new Date("2026-06-12T00:00:00Z"),
      endDate: null,
      imageUrl: null,
    };

    mockFetch({
      events: [newEvent],
      successfulMonthStarts: [monthStart],
    });

    const result = await syncHpsEvents();

    expect(result.inserted).toBe(1);
    expect(result.updated).toBe(0);
    const inserted = store.find((r) => r.sourceId === newEvent.sourceId);
    expect(inserted).toBeDefined();
    expect(inserted!.title).toBe("New District Event");
    expect(inserted!.status).toBe("approved");
  });

  // -------------------------------------------------------------------------
  it("updates existing HPS events when their title or startDate has changed", async () => {
    const monthStart = new Date(2026, 5, 1);

    const originalRow = makeDbRow(
      "hps:occur:upd_2026-06-18_2026-06-18",
      "Original Title",
      new Date("2026-06-18T00:00:00Z"),
    );
    store.push(originalRow);

    // Same sourceId, but the district renamed the event.
    const updatedEvent: HpsEvent = {
      ...toHpsEvent(originalRow),
      title: "Updated Title",
      description: "Updated Title",
    };

    mockFetch({
      events: [updatedEvent],
      successfulMonthStarts: [monthStart],
    });

    const result = await syncHpsEvents();

    expect(result.updated).toBe(1);
    expect(result.inserted).toBe(0);
    const row = store.find((r) => r.sourceId === originalRow.sourceId);
    expect(row!.title).toBe("Updated Title");
  });

  // -------------------------------------------------------------------------
  it("skips pruning for a successfully-scraped month when the scrape returned zero events (safety guard against parser drift)", async () => {
    const monthStart = new Date(2026, 5, 1);

    const rowA = makeDbRow(
      "hps:occur:aa_2026-06-08_2026-06-08",
      "Event AA",
      new Date("2026-06-08T00:00:00Z"),
    );
    const rowB = makeDbRow(
      "hps:occur:bb_2026-06-22_2026-06-22",
      "Event BB",
      new Date("2026-06-22T00:00:00Z"),
    );
    store.push(rowA, rowB);

    // Scrape says month was successful but returned no events — likely parser drift.
    mockFetch({
      events: [],
      successfulMonthStarts: [monthStart],
    });

    const result = await syncHpsEvents();

    expect(result.deleted).toBe(0);
    expect(store).toHaveLength(2);
  });
});

// ---------------------------------------------------------------------------
// Multi-occurrence deduplication
// ---------------------------------------------------------------------------

const TWO_OCCURRENCES: HpsEvent[] = [
  {
    title: "Regents Exam",
    description: "Regents Exam",
    category: "Education",
    organization: "Hempstead Public Schools",
    location: "Hempstead Public Schools",
    startDate: new Date("2026-06-10T08:00:00Z"),
    endDate: new Date("2026-06-10T12:00:00Z"),
    imageUrl: null,
    sourceId: "hps:occur:exam001_2026-06-10T08:00:00",
  },
  {
    title: "Regents Exam",
    description: "Regents Exam",
    category: "Education",
    organization: "Hempstead Public Schools",
    location: "Hempstead Public Schools",
    startDate: new Date("2026-06-20T08:00:00Z"),
    endDate: new Date("2026-06-20T12:00:00Z"),
    imageUrl: null,
    sourceId: "hps:occur:exam001_2026-06-20T08:00:00",
  },
];

describe("syncHpsEvents — multi-occurrence dedup", () => {
  beforeEach(() => {
    store.length = 0;
    vi.mocked(fetchHpsEvents).mockReset();
  });

  it("inserts both occurrences on first sync", async () => {
    mockFetch({ events: TWO_OCCURRENCES, successfulMonthStarts: [] });

    const result = await syncHpsEvents();

    expect(result.inserted).toBe(2);
    expect(result.updated).toBe(0);
    expect(result.skipped).toBe(0);
    expect(store).toHaveLength(2);
  });

  it("skips both occurrences on second sync of identical data", async () => {
    // Pre-populate store as if first sync already ran.
    store.push(
      makeDbRow(
        "hps:occur:exam001_2026-06-10T08:00:00",
        "Regents Exam",
        new Date("2026-06-10T08:00:00Z"),
      ),
      makeDbRow(
        "hps:occur:exam001_2026-06-20T08:00:00",
        "Regents Exam",
        new Date("2026-06-20T08:00:00Z"),
      ),
    );

    mockFetch({ events: TWO_OCCURRENCES, successfulMonthStarts: [] });

    const result = await syncHpsEvents();

    expect(result.inserted).toBe(0);
    expect(result.updated).toBe(0);
    expect(result.skipped).toBe(2);
  });

  it("each occurrence uses a distinct sourceId so they are stored as separate DB rows", async () => {
    mockFetch({ events: TWO_OCCURRENCES, successfulMonthStarts: [] });

    await syncHpsEvents();

    const sourceIds = store.map((r) => r.sourceId as string);
    expect(sourceIds).toContain("hps:occur:exam001_2026-06-10T08:00:00");
    expect(sourceIds).toContain("hps:occur:exam001_2026-06-20T08:00:00");
    expect(new Set(sourceIds).size).toBe(2);
  });
});
