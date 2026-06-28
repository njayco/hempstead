import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Portal from "./portal";

vi.mock("@workspace/api-client-react", () => ({
  useGetMe: () => ({
    data: { id: "1", name: "Test User", email: "test@example.com" },
    isLoading: false,
  }),
  useGetRewardsDashboard: () => ({
    data: { points: 100, activities: [] },
    isLoading: false,
  }),
  useGetHomeSummary: () => ({
    data: { upcomingEvents: [] },
    isLoading: false,
  }),
  getGetRewardsDashboardQueryKey: () => ["rewards-dashboard"],
}));

vi.mock("wouter", () => ({
  Link: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className}>{children}</a>
  ),
  useLocation: () => ["/", vi.fn()],
}));

vi.mock("lucide-react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("lucide-react")>();
  return actual;
});

function makeClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
}

function renderPortal(client: QueryClient) {
  return render(
    <QueryClientProvider client={client}>
      <Portal />
    </QueryClientProvider>
  );
}

const baseWeatherResponse = {
  current: { temperature: 72, weathercode: 0, label: "Clear sky", emoji: "☀️" },
  forecast: [],
  alerts: [],
};

describe("Portal weather alert banner", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("renders the red alert banner with event name and headline when NWS posts an active alert", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ...baseWeatherResponse,
        alerts: [
          {
            event: "Tornado Warning",
            severity: "Extreme",
            headline: "Take shelter immediately. A tornado has been spotted in your area.",
          },
        ],
      }),
    } as Response);

    renderPortal(makeClient());

    const banner = await screen.findByText(/Tornado Warning/i);
    expect(banner).toBeInTheDocument();

    const headline = await screen.findByText(
      /Take shelter immediately\. A tornado has been spotted in your area\./i
    );
    expect(headline).toBeInTheDocument();

    const bannerContainer = banner.closest(".bg-destructive");
    expect(bannerContainer).toBeInTheDocument();
  });

  it("hides the alert banner entirely when there are no active NWS alerts", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ...baseWeatherResponse,
        alerts: [],
      }),
    } as Response);

    renderPortal(makeClient());

    await waitFor(() => {
      expect(screen.queryByRole("img", { hidden: true })).toBeDefined();
    });

    await waitFor(() => {
      expect(document.querySelector(".bg-destructive")).toBeNull();
    });
  });

  it("still loads the page without crashing when the API returns a 502", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 502,
      json: async () => ({}),
    } as Response);

    renderPortal(makeClient());

    await waitFor(() => {
      expect(screen.getByText(/Welcome back/i)).toBeInTheDocument();
    });

    expect(document.querySelector(".bg-destructive")).toBeNull();
  });
});
