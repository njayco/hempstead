import { mediaUrl } from "@/lib/utils";
import { useGetNews, getGetNewsQueryKey } from "@workspace/api-client-react";
import { useParams } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

function safeHostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

export default function NewsDetail() {
  const params = useParams();
  const id = Number(params.id);
  const { data: news, isLoading } = useGetNews(id, { query: { enabled: !!id, queryKey: getGetNewsQueryKey(id) } });

  if (isLoading) {
    return <div className="container max-w-3xl mx-auto px-4 py-8"><Skeleton className="h-[400px] w-full" /></div>;
  }

  if (!news) {
    return <div className="container mx-auto px-4 py-8 text-center">Article not found.</div>;
  }

  const isExternalSource = !!news.sourceUrl && !news.body;

  return (
    <article className="container max-w-3xl mx-auto px-4 py-12">
      <div className="mb-8 space-y-4 text-center">
        <span className="text-primary font-medium text-sm bg-primary/10 px-3 py-1 rounded-full">{news.category}</span>
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight">{news.title}</h1>
        <p className="text-muted-foreground text-lg">
          By {news.author} • {format(new Date(news.publishedAt), 'MMMM d, yyyy')}
        </p>
      </div>

      {news.imageUrl && (
        <div className="w-full h-64 md:h-96 rounded-xl overflow-hidden mb-12">
          <img src={mediaUrl(news.imageUrl)} alt={news.title} className="w-full h-full object-cover" />
        </div>
      )}

      {isExternalSource ? (
        <div className="flex flex-col items-center gap-6 py-12 text-center">
          {news.summary && (
            <p className="text-muted-foreground text-lg max-w-prose">{news.summary}</p>
          )}
          <Button asChild size="lg">
            <a href={news.sourceUrl!} target="_blank" rel="noopener noreferrer">
              Read full story <ExternalLink className="ml-2 h-4 w-4" />
            </a>
          </Button>
          <p className="text-xs text-muted-foreground">Opens on {safeHostname(news.sourceUrl!)}</p>
        </div>
      ) : (
        <div className="prose dark:prose-invert max-w-none whitespace-pre-wrap text-lg leading-relaxed">
          {news.body}
        </div>
      )}
    </article>
  );
}
