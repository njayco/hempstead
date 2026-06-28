import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import SchoolDetail from "./detail";

vi.mock("@workspace/api-client-react", () => ({
  useGetSchool: vi.fn(),
  getGetSchoolQueryKey: vi.fn((id: number) => ["school", id]),
}));

vi.mock("wouter", () => ({
  useParams: vi.fn(() => ({ id: "1" })),
}));

vi.mock("@/lib/utils", () => ({
  mediaUrl: (url: string) => url,
  cn: (...args: unknown[]) => args.filter(Boolean).join(" "),
}));

import { useGetSchool } from "@workspace/api-client-react";
import { useParams } from "wouter";

const mockUseGetSchool = useGetSchool as ReturnType<typeof vi.fn>;
const mockUseParams = useParams as ReturnType<typeof vi.fn>;

function makeClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function renderDetail(client: QueryClient) {
  return render(
    <QueryClientProvider client={client}>
      <SchoolDetail />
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
    description: "The flagship public high school of the Hempstead Union Free School District.",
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
    description: "Serving grades 6-8 with a focus on STEM enrichment.",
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
    description: "Elementary school serving the Hempstead community.",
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
    description: "Elementary school in the heart of Hempstead.",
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
    description: "A welcoming neighborhood elementary school.",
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
    description: "Honoring the legacy of civil rights pioneer Joseph A. McNeil.",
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
    description: "Community elementary school emphasizing literacy and the arts.",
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
    description: "The Rhodes Academy for the Humanities and the Arts.",
  },
];

describe("School detail page — Visit Website link", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it.each(districtSchools)(
    "'$name' detail page shows Visit Website pointing to $website",
    async (school) => {
      mockUseParams.mockReturnValue({ id: String(school.id) });
      mockUseGetSchool.mockReturnValue({ data: school, isLoading: false });

      renderDetail(makeClient());

      const link = await screen.findByText("Visit Website");
      expect(link.tagName.toLowerCase()).toBe("a");
      expect(link.getAttribute("href")).toBe(school.website);
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    }
  );

  it("shows loading skeleton while data is fetching", () => {
    mockUseParams.mockReturnValue({ id: "1" });
    mockUseGetSchool.mockReturnValue({ data: undefined, isLoading: true });

    const { container } = renderDetail(makeClient());
    const skeletons = container.querySelectorAll(".animate-pulse");
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it("shows 'School not found.' when school data is absent and not loading", async () => {
    mockUseParams.mockReturnValue({ id: "999" });
    mockUseGetSchool.mockReturnValue({ data: undefined, isLoading: false });

    renderDetail(makeClient());

    expect(await screen.findByText("School not found.")).toBeInTheDocument();
  });

  it("does not render a Visit Website link when school has no website", async () => {
    mockUseParams.mockReturnValue({ id: "1" });
    mockUseGetSchool.mockReturnValue({
      data: { ...districtSchools[0], website: null },
      isLoading: false,
    });

    renderDetail(makeClient());

    await screen.findByText(districtSchools[0].name);
    expect(screen.queryByText("Visit Website")).toBeNull();
  });
});
