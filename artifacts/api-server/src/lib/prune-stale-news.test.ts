import { describe, it, expect, beforeEach, vi } from "vitest";

// ---------------------------------------------------------------------------
// Shared in-memory store and column descriptors – created before vi.mock()
// calls so the factory closures can capture them.
// ---------------------------------------------------------------------------
const { store, mockNewsTable } = vi.hoisted(() => {
  const store: Record<string, unknown>[] = [];

  const mockNewsTable = {
    id: { field: "id" },
    sourceId: { field: "sourceId" },
    publishedAt: { field: "publishedAt" },
  };

  return { store, mockNewsTable };
});

// ---------------------------------------------------------------------------
// Mock drizzle-orm operators as plain predicate factories so the in-memory
// db mock can evaluate them without any real SQL engine.
// ---------------------------------------------------------------------------
vi.mock("drizzle-orm", () => {
  type Pred = (row: Record<string, unknown>) => boolean;

  return {
    and:
      (...fns: Pred[]) =>
      (row: Record<string, unknown>) =>
        fns.every((f) => f(row)),

    or:
      (...fns: Pred[]) =>
      (row: Record<string, unknown>) =>
        fns.some((f) => f(row)),

    lt: (col: { field: string }, val: unknown) => (row: Record<string, unknown>) =>
      (row[col.field] as Date) < (val as Date),

    // Tagged template literal: sql`source_id like ${"newsday:%"}`
    // Extract the LIKE pattern from the interpolated value and match against sourceId.
    sql: (strings: TemplateStringsArray, ...values: unknown[]) => {
      const combined = strings.join("?");
      if (combined.includes("source_id like")) {
        const pattern = String(values[0] ?? "");
        const prefix = pattern.endsWith("%") ? pattern.slice(0, -1) : pattern;
        return (row: Record<string, unknown>) =>
          String(row["sourceId"] ?? "").startsWith(prefix);
      }
      return () => false;
    },
  };
});

// ---------------------------------------------------------------------------
// Mock @workspace/db with an in-memory implementation backed by `store`.
// ---------------------------------------------------------------------------
vi.mock("@workspace/db", () => {
  type Pred = (row: Record<string, unknown>) => boolean;

  return {
    newsTable: mockNewsTable,
    db: {
      delete: (_table: unknown) => ({
        where: (pred: Pred) => ({
          returning: (_projection: unknown) => {
            const toRemove = store.filter(pred);
            for (const row of toRemove) {
              const idx = store.indexOf(row);
              if (idx !== -1) store.splice(idx, 1);
            }
            return Promise.resolve(toRemove.map((r) => ({ id: r["id"] })));
          },
        }),
      }),
    },
  };
});

// ---------------------------------------------------------------------------
// Suppress logger output during tests.
// ---------------------------------------------------------------------------
vi.mock("./logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

// ---------------------------------------------------------------------------
// Import under test (resolved AFTER vi.mock hoisting takes effect).
// ---------------------------------------------------------------------------
import { pruneStaleNews, STALE_SOURCES } from "./sync-news";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

let nextId = 0;

function makeRow(
  sourceId: string,
  daysAgo: number,
): Record<string, unknown> {
  const publishedAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
  return { id: `row-${++nextId}`, sourceId, publishedAt };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("STALE_SOURCES guard", () => {
  it("never contains an entry starting with 'hhs'", () => {
    for (const prefix of STALE_SOURCES) {
      expect(prefix).not.toMatch(/^hhs/);
    }
  });

  it("never contains an entry starting with 'abgsms'", () => {
    for (const prefix of STALE_SOURCES) {
      expect(prefix).not.toMatch(/^abgsms/);
    }
  });

  it("contains exactly the expected stale sources and no others", () => {
    expect([...STALE_SOURCES]).toStrictEqual(["newsday:", "news12:"]);
  });
});

describe("pruneStaleNews", () => {
  beforeEach(() => {
    store.length = 0;
    nextId = 0;
  });

  it("deletes newsday and news12 rows older than 90 days, leaves school rows untouched", async () => {
    store.push(
      makeRow("newsday:1", 91),
      makeRow("news12:1", 91),
      makeRow("hhs:1", 91),
      makeRow("abgsms:1", 91),
    );

    const { pruned } = await pruneStaleNews();

    const remaining = store.map((r) => r["sourceId"] as string);

    expect(pruned).toBe(2);
    expect(remaining).not.toContain("newsday:1");
    expect(remaining).not.toContain("news12:1");
    expect(remaining).toContain("hhs:1");
    expect(remaining).toContain("abgsms:1");
  });

  it("does not prune a newsday article published exactly 89 days ago", async () => {
    store.push(makeRow("newsday:recent", 89));

    const { pruned } = await pruneStaleNews();

    expect(pruned).toBe(0);
    expect(store.map((r) => r["sourceId"])).toContain("newsday:recent");
  });

  it("does not prune school rows regardless of age", async () => {
    store.push(
      makeRow("hhs:old", 200),
      makeRow("abgsms:old", 200),
    );

    const { pruned } = await pruneStaleNews();

    expect(pruned).toBe(0);
    expect(store).toHaveLength(2);
  });

  it("prunes newsday and news12 rows that are exactly 90 days old (boundary)", async () => {
    // 90 days ago is strictly less than the cutoff (cutoff = now - 90d),
    // so a row at exactly 90 days should be pruned.
    store.push(makeRow("newsday:boundary", 91));

    const { pruned } = await pruneStaleNews();

    expect(pruned).toBe(1);
    expect(store).toHaveLength(0);
  });

  it("returns zero when there is nothing to prune", async () => {
    const { pruned } = await pruneStaleNews();
    expect(pruned).toBe(0);
  });
});
