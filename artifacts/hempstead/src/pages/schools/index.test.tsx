import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Schools from "./index";

vi.mock("@workspace/api-client-react", () => ({
  useListSchools: vi.fn(),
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
  useLocation: () => ["/schools", vi.fn()],
}));

vi.mock("@/lib/utils", () => ({
  mediaUrl: (url: string) => url,
  cn: (...args: unknown[]) => args.filter(Boolean).join(" "),
}));

import { useListSchools } from "@workspace/api-client-react";

const mockUseListSchools = useListSchools as ReturnType<typeof vi.fn>;

function makeClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function renderSchools(client: QueryClient) {
  return render(
    <QueryClientProvider client={client}>
      <Schools />
    </QueryClientProvider>
  );
}

const districtSchools = [
  {
    id: 1,
    name: "Hempstead High School",
    type: "high",
    address: "201 President Street, Hempstead, NY 11550",
    phone: "(516) 434-4200",
    website: "https://hhs.hempsteadschools.org/",
    gradeRange: "9-12",
    mascot: "Tigers",
    imageUrl: null,
    description: "Flagship high school.",
  },
  {
    id: 2,
    name: "Alverta B. Gray Schultz Middle School",
    type: "middle",
    address: "70 Greenwich Street, Hempstead, NY 11550",
    phone: "(516) 434-4300",
    website: "https://abgsms.hempsteadschools.org/",
    gradeRange: "6-8",
    mascot: "Panthers",
    imageUrl: null,
    description: "Middle school.",
  },
  {
    id: 3,
    name: "Barack Obama Elementary School",
    type: "elementary",
    address: "176 William Street, Hempstead, NY 11550",
    phone: "(516) 434-4400",
    website: "https://boes.hempsteadschools.org/",
    gradeRange: "K-5",
    mascot: null,
    imageUrl: null,
    description: "Elementary school.",
  },
  {
    id: 4,
    name: "David Paterson Elementary School",
    type: "elementary",
    address: "40 Fulton Street, Hempstead, NY 11550",
    phone: "(516) 434-4450",
    website: "https://dpes.hempsteadschools.org/",
    gradeRange: "K-5",
    mascot: null,
    imageUrl: null,
    description: "Elementary school.",
  },
  {
    id: 5,
    name: "Jackson Elementary School",
    type: "elementary",
    address: "451 Jackson Street, Hempstead, NY 11550",
    phone: "(516) 434-4650",
    website: "https://jmes.hempsteadschools.org/",
    gradeRange: "K-5",
    mascot: "Cubs",
    imageUrl: null,
    description: "Elementary school.",
  },
  {
    id: 6,
    name: "Joseph A. McNeil Elementary School",
    type: "elementary",
    address: "335 South Franklin Street, Hempstead, NY 11550",
    phone: "(516) 434-4500",
    website: "https://james.hempsteadschools.org/",
    gradeRange: "K-5",
    mascot: null,
    imageUrl: null,
    description: "Elementary school.",
  },
  {
    id: 7,
    name: "Prospect Elementary School",
    type: "elementary",
    address: "265 Peninsula Boulevard, Hempstead, NY 11550",
    phone: "(516) 434-4701",
    website: "https://pes.hempsteadschools.org/",
    gradeRange: "K-5",
    mascot: "Eagles",
    imageUrl: null,
    description: "Elementary school.",
  },
  {
    id: 8,
    name: "Rhodes Academy Elementary School",
    type: "elementary",
    address: "270 Washington Street, Hempstead, NY 11550",
    phone: "(516) 434-4800",
    website: "https://raes.hempsteadschools.org/",
    gradeRange: "K-5",
    mascot: null,
    imageUrl: null,
    description: "Elementary school.",
  },
];

describe("Schools Hub index — school card detail page links", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("renders a card for every district school", async () => {
    mockUseListSchools.mockReturnValue({ data: districtSchools, isLoading: false });
    renderSchools(makeClient());

    for (const school of districtSchools) {
      expect(await screen.findByText(school.name)).toBeInTheDocument();
    }
  });

  it.each(districtSchools)(
    "school card for '$name' links to /schools/$id",
    async (school) => {
      mockUseListSchools.mockReturnValue({ data: [school], isLoading: false });
      renderSchools(makeClient());

      const nameEl = await screen.findByText(school.name);
      const anchor = nameEl.closest("a");
      expect(anchor).not.toBeNull();
      expect(anchor!.getAttribute("href")).toBe(`/schools/${school.id}`);
    }
  );

  it("shows skeletons while loading", () => {
    mockUseListSchools.mockReturnValue({ data: undefined, isLoading: true });
    const { container } = renderSchools(makeClient());
    const skeletons = container.querySelectorAll(".animate-pulse");
    expect(skeletons.length).toBeGreaterThan(0);
  });
});
