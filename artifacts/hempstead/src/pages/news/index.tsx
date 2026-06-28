import { mediaUrl } from "@/lib/utils";
import { useListNews } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { useState, useMemo } from "react";

const RESULT_ABBR: Record<string, string> = {
  Win: "W",
  Loss: "L",
  Tie: "T",
};

function parseAthleticsScore(title: string): { label: string; result: "win" | "loss" | "tie" } | null {
  const resultMatch = title.match(/:\s*(Win|Loss|Tie)\s+vs\./i);
  const scoreMatch = title.match(/\((\d+)[–\-](\d+)\)/);
  if (!resultMatch || !scoreMatch) return null;
  const word = resultMatch[1] as string;
  const abbr = RESULT_ABBR[word] ?? word[0];
  const resultKey = word.toLowerCase() as "win" | "loss" | "tie";
  return { label: `${abbr} ${scoreMatch[1]}–${scoreMatch[2]}`, result: resultKey };
}

const SCORE_COLORS = {
  win: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  loss: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  tie: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
};

export default function News() {
  const { data: newsList, isLoading } = useListNews();
  const [activeCategory, setActiveCategory] = useState<string>("All");

  const categories = useMemo(() => {
    if (!newsList) return [];
    const seen = new Set<string>();
    newsList.forEach((n) => seen.add(n.category));
    // "Sports" is always included regardless of whether any sports articles
    // exist at the moment. Athletics results sync periodically, so the tab
    // must remain visible and show a friendly "no results yet" empty state
    // rather than disappearing. If categories ever become server-driven,
    // the API must guarantee "Sports" is always in its availableCategories
    // list to preserve this behavior.
    seen.add("Sports");
    return ["All", ...Array.from(seen).sort()];
  }, [newsList]);

  const filtered = useMemo(() => {
    if (!newsList) return [];
    if (activeCategory === "All") return newsList;
    return newsList.filter((n) => n.category === activeCategory);
  }, [newsList, activeCategory]);

  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Local News</h1>
        <p className="text-muted-foreground">Stay up to date with the latest from Hempstead.</p>
      </div>

      {!isLoading && categories.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors border ${
                activeCategory === cat
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background text-muted-foreground border-border hover:border-primary/50 hover:text-foreground"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {isLoading ? (
          Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-48 w-full" />)
        ) : filtered.map((news) => {
          const isAthletics = news.author === "Hempstead Athletics";
          const score = isAthletics ? parseAthleticsScore(news.title) : null;

          return (
            <Link key={news.id} href={`/news/${news.id}`}>
              <Card className="hover:border-primary/50 transition-colors cursor-pointer h-full overflow-hidden">
                <div className="flex flex-col sm:flex-row h-full">
                  {news.imageUrl && (
                    <div className="w-full sm:w-48 h-48 sm:h-auto flex-shrink-0">
                      <img src={mediaUrl(news.imageUrl)} alt={news.title} className="w-full h-full object-cover" />
                    </div>
                  )}
                  <CardContent className="p-6 flex flex-col justify-center gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm text-muted-foreground">
                        {format(new Date(news.publishedAt), 'MMM d, yyyy')} • {news.category}
                      </span>
                      {score && (
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${SCORE_COLORS[score.result]}`}>
                          {score.label}
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-xl line-clamp-2">{news.title}</h3>
                    <p className="text-muted-foreground text-sm line-clamp-2">{news.summary}</p>
                    <p className="text-xs text-muted-foreground/70 mt-auto">
                      By {news.author}
                    </p>
                  </CardContent>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      {!isLoading && filtered.length === 0 && (
        <div className="text-center text-muted-foreground py-12 space-y-1">
          {activeCategory === "Sports" ? (
            <>
              <p className="font-medium">No sports results yet.</p>
              <p className="text-sm">Game results are synced periodically — check back soon.</p>
            </>
          ) : (
            <p>No articles in this category yet.</p>
          )}
        </div>
      )}
    </div>
  );
}
