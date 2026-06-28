import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import News from "./index";

const mockNewsList: unknown[] = [];

vi.mock("@workspace/api-client-react", () => ({
  useListNews: () => ({ data: mockNewsList, isLoading: false }),
}));

vi.mock("wouter", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("@/lib/utils", () => ({
  mediaUrl: (url: string) => url,
  cn: (...args: string[]) => args.filter(Boolean).join(" "),
}));

const educationArticle = {
  id: "1",
  title: "School board meeting recap",
  summary: "The board discussed the budget.",
  category: "Education",
  author: "Staff",
  publishedAt: "2026-06-01T12:00:00Z",
  imageUrl: null,
  sourceUrl: null,
  isExternal: false,
};

function makeClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function renderNews() {
  return render(
    <QueryClientProvider client={makeClient()}>
      <News />
    </QueryClientProvider>
  );
}

describe("News page — Sports tab with no synced games", () => {
  beforeEach(() => {
    mockNewsList.length = 0;
  });

  it("shows the Sports tab even when no sports articles exist", async () => {
    mockNewsList.push(educationArticle);
    renderNews();

    expect(await screen.findByRole("button", { name: /sports/i })).toBeInTheDocument();
  });

  it("shows a friendly message when Sports tab is selected and no results exist", async () => {
    mockNewsList.push(educationArticle);
    const user = userEvent.setup();
    renderNews();

    const sportsTab = await screen.findByRole("button", { name: /sports/i });
    await user.click(sportsTab);

    expect(await screen.findByText(/no sports results yet/i)).toBeInTheDocument();
    expect(await screen.findByText(/game results are synced periodically/i)).toBeInTheDocument();
  });

  it("does not show the sports-specific message when a non-Sports category is active", async () => {
    mockNewsList.push(educationArticle);
    renderNews();

    expect(screen.queryByText(/no sports results yet/i)).not.toBeInTheDocument();
  });
});
