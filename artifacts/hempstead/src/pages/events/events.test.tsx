import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Events from "./index";

vi.mock("@workspace/api-client-react", () => ({
  useListEvents: vi.fn(),
  useCreateEvent: vi.fn(),
  getListEventsQueryKey: vi.fn(() => ["events"]),
}));

vi.mock("wouter", () => ({
  Link: ({
    href,
    children,
  }: {
    href: string;
    children: React.ReactNode;
  }) => <a href={href}>{children}</a>,
  useLocation: () => ["/events", vi.fn()],
}));

vi.mock("@/lib/utils", () => ({
  mediaUrl: (url: string) => url,
  cn: (...args: unknown[]) => args.filter(Boolean).join(" "),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useListEvents, useCreateEvent } from "@workspace/api-client-react";

const mockUseListEvents = useListEvents as ReturnType<typeof vi.fn>;
const mockUseCreateEvent = useCreateEvent as ReturnType<typeof vi.fn>;

function makeClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function renderEvents(client: QueryClient) {
  return render(
    <QueryClientProvider client={client}>
      <Events />
    </QueryClientProvider>
  );
}

const mutate = vi.fn();
const creatorStub = { mutate, isPending: false };

beforeEach(() => {
  vi.resetAllMocks();
  mockUseCreateEvent.mockReturnValue(creatorStub);
});

describe("Official Source badge — regular event card", () => {
  it("renders an <a> with the village calendar deep-link when EID is present", async () => {
    mockUseListEvents.mockReturnValue({
      data: [
        {
          id: 1,
          title: "Town Hall Meeting",
          description: "Monthly meeting",
          category: "Community",
          organization: null,
          location: "Village Hall",
          startDate: "2026-07-01T18:00:00Z",
          endDate: null,
          imageUrl: null,
          sourceId: "villageofhempstead:EID:9001",
          status: "approved",
        },
      ],
      isLoading: false,
    });

    renderEvents(makeClient());

    const badge = await screen.findByText("Official Source");
    const anchor = badge.closest("a");
    expect(anchor).not.toBeNull();
    expect(anchor!.getAttribute("href")).toBe(
      "https://www.villageofhempstead.org/Calendar.aspx?EID=9001"
    );
    expect(anchor!.getAttribute("target")).toBe("_blank");
  });

  it("falls back to root village domain when no EID is in sourceId", async () => {
    mockUseListEvents.mockReturnValue({
      data: [
        {
          id: 2,
          title: "Community Picnic",
          description: "Annual picnic",
          category: "Community",
          organization: null,
          location: "Memorial Park",
          startDate: "2026-07-04T12:00:00Z",
          endDate: null,
          imageUrl: null,
          sourceId: "villageofhempstead:no-eid-here",
          status: "approved",
        },
      ],
      isLoading: false,
    });

    renderEvents(makeClient());

    const badge = await screen.findByText("Official Source");
    const anchor = badge.closest("a");
    expect(anchor!.getAttribute("href")).toBe(
      "https://www.villageofhempstead.org"
    );
  });

  it("renders the library LibCal deep-link for a library event", async () => {
    mockUseListEvents.mockReturnValue({
      data: [
        {
          id: 3,
          title: "Story Time",
          description: "Kids story time",
          category: "Library",
          organization: null,
          location: "Hempstead Library",
          startDate: "2026-07-05T10:00:00Z",
          endDate: null,
          imageUrl: null,
          sourceId: "hempsteadlibrary:LIBCAL:55555",
          status: "approved",
        },
      ],
      isLoading: false,
    });

    renderEvents(makeClient());

    const badge = await screen.findByText("Official Source");
    const anchor = badge.closest("a");
    expect(anchor!.getAttribute("href")).toBe(
      "https://hempsteadlibrary.libcal.com/event/55555"
    );
  });

  it("renders the school district calendar URL for an hps event", async () => {
    mockUseListEvents.mockReturnValue({
      data: [
        {
          id: 4,
          title: "School Board Meeting",
          description: "Board meeting",
          category: "Education",
          organization: null,
          location: "District HQ",
          startDate: "2026-07-10T19:00:00Z",
          endDate: null,
          imageUrl: null,
          sourceId: "hps:event:77",
          status: "approved",
        },
      ],
      isLoading: false,
    });

    renderEvents(makeClient());

    const badge = await screen.findByText("Official Source");
    const anchor = badge.closest("a");
    expect(anchor!.getAttribute("href")).toBe(
      "https://www.hempsteadschools.org/calendar/district-calendar"
    );
  });

  it("does not render an Official Source badge when sourceId is absent", async () => {
    mockUseListEvents.mockReturnValue({
      data: [
        {
          id: 5,
          title: "Community Bake Sale",
          description: "Yummy",
          category: "Community",
          organization: null,
          location: "Town Square",
          startDate: "2026-07-15T09:00:00Z",
          endDate: null,
          imageUrl: null,
          sourceId: null,
          status: "approved",
        },
      ],
      isLoading: false,
    });

    renderEvents(makeClient());

    await screen.findByText("Community Bake Sale");
    expect(screen.queryByText("Official Source")).toBeNull();
  });
});

describe("Official Source badge — athletics event card", () => {
  it("renders the athletics schedule URL for an athletics-game- event", async () => {
    mockUseListEvents.mockReturnValue({
      data: [
        {
          id: 10,
          title: "Soccer: Hempstead vs. Valley Stream (Home)",
          description: "",
          category: "Athletics",
          organization: null,
          location: "Hempstead Stadium",
          startDate: "2026-07-20T15:00:00Z",
          endDate: null,
          imageUrl: null,
          sourceId: "athletics-game-soccer-001",
          status: "approved",
        },
      ],
      isLoading: false,
    });

    renderEvents(makeClient());

    const badge = await screen.findByText("Official Source");
    const anchor = badge.closest("a");
    expect(anchor).not.toBeNull();
    expect(anchor!.getAttribute("href")).toBe(
      "https://hempsteadathletics.digitalsports.com/pages/schedule/schedule.php"
    );
    expect(anchor!.getAttribute("target")).toBe("_blank");
  });

  it("renders the athletics badge for an away game as well", async () => {
    mockUseListEvents.mockReturnValue({
      data: [
        {
          id: 11,
          title: "Basketball: Hempstead vs. Uniondale (Away)",
          description: "",
          category: "Athletics",
          organization: null,
          location: "Uniondale Gym",
          startDate: "2026-07-22T17:00:00Z",
          endDate: null,
          imageUrl: null,
          sourceId: "athletics-game-basketball-2026",
          status: "approved",
        },
      ],
      isLoading: false,
    });

    renderEvents(makeClient());

    const badge = await screen.findByText("Official Source");
    const anchor = badge.closest("a");
    expect(anchor!.getAttribute("href")).toBe(
      "https://hempsteadathletics.digitalsports.com/pages/schedule/schedule.php"
    );
  });
});
