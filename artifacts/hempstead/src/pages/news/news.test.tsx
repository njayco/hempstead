import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import News from "./index";

vi.mock("@workspace/api-client-react", () => ({
  useListNews: vi.fn(),
}));

vi.mock("wouter", () => ({
  Link: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
  useLocation: () => ["/news", vi.fn()],
}));

vi.mock("@/lib/utils", () => ({
  mediaUrl: (url: string) => url,
  cn: (...args: unknown[]) => args.filter(Boolean).join(" "),
}));

vi.mock("lucide-react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("lucide-react")>();
  return actual;
});

import { useListNews } from "@workspace/api-client-react";

const mockUseListNews = useListNews as ReturnType<typeof vi.fn>;

function makeClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
}

function renderNews(client: QueryClient) {
  return render(
    <QueryClientProvider client={client}>
      <News />
    </QueryClientProvider>
  );
}

const baseLossArticle = {
  id: "loss-1",
  title: "Boys Soccer: Loss vs. Valley Stream (1–3)",
  summary: "The team fell short in a tough road game.",
  author: "Hempstead Athletics",
  category: "Sports",
  publishedAt: "2026-06-20T12:00:00Z",
  imageUrl: null,
};

const baseTieArticle = {
  id: "tie-1",
  title: "Girls Soccer: Tie vs. Uniondale (2–2)",
  summary: "A hard-fought draw on home turf.",
  author: "Hempstead Athletics",
  category: "Sports",
  publishedAt: "2026-06-19T12:00:00Z",
  imageUrl: null,
};

describe("News score badge — Loss and Tie results", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("shows a red L badge for a Loss article after clicking Sports filter", async () => {
    mockUseListNews.mockReturnValue({
      data: [baseLossArticle],
      isLoading: false,
    });

    renderNews(makeClient());

    const sportsFilter = await screen.findByRole("button", { name: /Sports/i });
    fireEvent.click(sportsFilter);

    await waitFor(() => {
      const badge = screen.getByText(/^L 1–3$/);
      expect(badge).toBeInTheDocument();
      expect(badge.className).toMatch(/bg-red/);
    });
  });

  it("shows a yellow T badge for a Tie article after clicking Sports filter", async () => {
    mockUseListNews.mockReturnValue({
      data: [baseTieArticle],
      isLoading: false,
    });

    renderNews(makeClient());

    const sportsFilter = await screen.findByRole("button", { name: /Sports/i });
    fireEvent.click(sportsFilter);

    await waitFor(() => {
      const badge = screen.getByText(/^T 2–2$/);
      expect(badge).toBeInTheDocument();
      expect(badge.className).toMatch(/bg-yellow/);
    });
  });

  it("shows both Loss and Tie badges when both articles are present", async () => {
    mockUseListNews.mockReturnValue({
      data: [baseLossArticle, baseTieArticle],
      isLoading: false,
    });

    renderNews(makeClient());

    const sportsFilter = await screen.findByRole("button", { name: /Sports/i });
    fireEvent.click(sportsFilter);

    await waitFor(() => {
      const lossBadge = screen.getByText(/^L 1–3$/);
      expect(lossBadge).toBeInTheDocument();
      expect(lossBadge.className).toMatch(/bg-red/);

      const tieBadge = screen.getByText(/^T 2–2$/);
      expect(tieBadge).toBeInTheDocument();
      expect(tieBadge.className).toMatch(/bg-yellow/);
    });
  });
});
