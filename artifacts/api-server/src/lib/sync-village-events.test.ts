import { describe, it, expect, beforeEach, vi } from "vitest";

// ---------------------------------------------------------------------------
// Shared in-memory store and column descriptors – created before vi.mock()
// calls so the factory closures can capture them.
// ---------------------------------------------------------------------------
const { store, mockEventsTable, mockVillageSyncLogTable } = vi.hoisted(() => {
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

  const mockVillageSyncLogTable = {
    syncedAt: { field: "syncedAt" },
  };

  return { store, mockEventsTable, mockVillageSyncLogTable };
});

// ---------------------------------------------------------------------------
// Mock drizzle-orm operators as plain predicate factories.
// ---------------------------------------------------------------------------
vi.mock("drizzle-orm", () => ({
  eq: (col: { field: string }, val: unknown) => (row: Record<string, unknown>) =>
    row[col.field] === val,
  desc: (col: { field: string }) => col,
}));

// ---------------------------------------------------------------------------
// Mock @workspace/db with an in-memory implementation backed by `store`.
// ---------------------------------------------------------------------------
vi.mock("@workspace/db", () => {
  type Pred = (row: Record<string, unknown>) => boolean;

  return {
    eventsTable: mockEventsTable,
    villageSyncLogTable: mockVillageSyncLogTable,
    db: {
      select: () => ({
        from: (_table: unknown) => ({
          where: (pred: Pred) =>
            Promise.resolve(store.filter(pred).map((row) => ({ ...row }))),
          orderBy: (_col: unknown) => ({
            limit: (_n: number) => Promise.resolve([]),
          }),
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
// Mock village-rss so we control what fetchVillageEvents returns.
// ---------------------------------------------------------------------------
vi.mock("./village-rss", () => ({
  fetchVillageEvents: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Mock sync dependencies so only village events logic runs.
// ---------------------------------------------------------------------------
vi.mock("./sync-library-events", () => ({
  syncLibraryEvents: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./sync-hps-events", () => ({
  syncHpsEvents: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./sync-college-events", () => ({
  syncAllCollegeEvents: vi.fn().mockResolvedValue(undefined),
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
import { syncVillageEvents } from "./sync-village-events";
import { fetchVillageEvents } from "./village-rss";
import type { VillageEvent } from "./village-rss";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeDbRow(
  sourceId: string,
  overrides: Partial<Record<string, unknown>> = {},
): Record<string, unknown> {
  return {
    sourceId,
    title: "Summer Concert",
    description: "A free outdoor concert in the park.",
    category: "Music",
    organization: "Village of Hempstead",
    location: "Hempstead Village Hall",
    startDate: new Date("2026-07-04T18:00:00Z"),
    endDate: new Date("2026-07-04T21:00:00Z"),
    imageUrl: null,
    status: "approved",
    ...overrides,
  };
}

function makeVillageEvent(
  sourceId: string,
  overrides: Partial<VillageEvent> = {},
): VillageEvent {
  return {
    sourceId,
    title: "Summer Concert",
    description: "A free outdoor concert in the park.",
    category: "Music",
    organization: "Village of Hempstead",
    location: "Hempstead Village Hall",
    startDate: new Date("2026-07-04T18:00:00Z"),
    endDate: new Date("2026-07-04T21:00:00Z"),
    imageUrl: null,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("syncVillageEvents", () => {
  beforeEach(() => {
    store.length = 0;
    vi.mocked(fetchVillageEvents).mockReset();
  });

  // -------------------------------------------------------------------------
  it("updates DB row and returns updated=1, skipped=0 when a changed event is synced", async () => {
    const sourceId = "villageofhempstead:EID:1001";

    store.push(
      makeDbRow(sourceId, {
        title: "Original Title",
        location: "Old Location",
      }),
    );

    vi.mocked(fetchVillageEvents).mockResolvedValue([
      makeVillageEvent(sourceId, {
        title: "Updated Title",
        location: "New Location",
      }),
    ]);

    const result = await syncVillageEvents();

    expect(result.updated).toBe(1);
    expect(result.skipped).toBe(0);
    expect(result.inserted).toBe(0);

    const row = store.find((r) => r.sourceId === sourceId);
    expect(row).toBeDefined();
    expect(row!.title).toBe("Updated Title");
    expect(row!.location).toBe("New Location");
  });

  // -------------------------------------------------------------------------
  it("returns skipped=1, updated=0 when an existing event has no changes", async () => {
    const sourceId = "villageofhempstead:EID:1002";
    const startDate = new Date("2026-07-04T18:00:00Z");

    store.push(
      makeDbRow(sourceId, {
        title: "Summer Concert",
        description: "A free outdoor concert in the park.",
        location: "Hempstead Village Hall",
        startDate,
      }),
    );

    vi.mocked(fetchVillageEvents).mockResolvedValue([
      makeVillageEvent(sourceId, { startDate }),
    ]);

    const result = await syncVillageEvents();

    expect(result.skipped).toBe(1);
    expect(result.updated).toBe(0);
    expect(result.inserted).toBe(0);
  });

  // -------------------------------------------------------------------------
  it("inserts a new event when no matching sourceId exists", async () => {
    const sourceId = "villageofhempstead:EID:1003";

    vi.mocked(fetchVillageEvents).mockResolvedValue([
      makeVillageEvent(sourceId),
    ]);

    const result = await syncVillageEvents();

    expect(result.inserted).toBe(1);
    expect(result.updated).toBe(0);
    expect(result.skipped).toBe(0);

    const row = store.find((r) => r.sourceId === sourceId);
    expect(row).toBeDefined();
    expect(row!.status).toBe("approved");
    expect(row!.title).toBe("Summer Concert");
  });

  // -------------------------------------------------------------------------
  it("updates the description when it changes, leaving other fields intact", async () => {
    const sourceId = "villageofhempstead:EID:1004";

    store.push(makeDbRow(sourceId, { description: "Old description." }));

    vi.mocked(fetchVillageEvents).mockResolvedValue([
      makeVillageEvent(sourceId, { description: "New description with more detail." }),
    ]);

    const result = await syncVillageEvents();

    expect(result.updated).toBe(1);

    const row = store.find((r) => r.sourceId === sourceId);
    expect(row!.description).toBe("New description with more detail.");
    expect(row!.title).toBe("Summer Concert");
    expect(row!.status).toBe("approved");
  });

  // -------------------------------------------------------------------------
  it("handles a mix of new, changed, and unchanged events in one sync", async () => {
    const idUnchanged = "villageofhempstead:EID:2001";
    const idChanged = "villageofhempstead:EID:2002";
    const idNew = "villageofhempstead:EID:2003";

    const sharedDate = new Date("2026-08-01T10:00:00Z");

    store.push(
      makeDbRow(idUnchanged, { startDate: sharedDate }),
      makeDbRow(idChanged, { title: "Before Change", startDate: sharedDate }),
    );

    vi.mocked(fetchVillageEvents).mockResolvedValue([
      makeVillageEvent(idUnchanged, { startDate: sharedDate }),
      makeVillageEvent(idChanged, { title: "After Change", startDate: sharedDate }),
      makeVillageEvent(idNew, { startDate: sharedDate }),
    ]);

    const result = await syncVillageEvents();

    expect(result.inserted).toBe(1);
    expect(result.updated).toBe(1);
    expect(result.skipped).toBe(1);

    const changedRow = store.find((r) => r.sourceId === idChanged);
    expect(changedRow!.title).toBe("After Change");

    const newRow = store.find((r) => r.sourceId === idNew);
    expect(newRow).toBeDefined();
  });
});
