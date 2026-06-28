import { mediaUrl } from "@/lib/utils";
import { getOfficialSource, parseAthleticsTitle, sportEmoji } from "@/lib/events";
import { useGetEvent, getGetEventQueryKey } from "@workspace/api-client-react";
import { useParams } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, MapPin, Clock, ShieldCheck, ExternalLink, Swords, Trophy } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";

export default function EventDetail() {
  const params = useParams();
  const id = Number(params.id);
  const { data: event, isLoading } = useGetEvent(id, { query: { enabled: !!id, queryKey: getGetEventQueryKey(id) } });

  if (isLoading) {
    return <div className="container mx-auto px-4 py-8"><Skeleton className="h-[400px] w-full" /></div>;
  }

  if (!event) {
    return <div className="container mx-auto px-4 py-8 text-center">Event not found.</div>;
  }

  const official = getOfficialSource(event.sourceId);
  const isAthletics = event.sourceId?.startsWith("athletics-game-") ?? false;
  const athleticsInfo = isAthletics ? parseAthleticsTitle(event.title) : null;

  return (
    <div className="container max-w-4xl mx-auto px-4 py-8">
      {event.imageUrl && (
        <div className="w-full h-64 md:h-96 rounded-xl overflow-hidden mb-8">
          <img src={mediaUrl(event.imageUrl)} alt={event.title} className="w-full h-full object-cover" />
        </div>
      )}
      <div className="flex flex-col md:flex-row gap-8">
        <div className="flex-1 space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              {athleticsInfo ? (
                <>
                  <span className="text-sm font-semibold text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/50 px-3 py-1 rounded-full">
                    {sportEmoji(athleticsInfo.sport)} {athleticsInfo.sport}
                  </span>
                  <span className={`text-sm font-semibold px-3 py-1 rounded-full ${
                    athleticsInfo.isHome
                      ? "bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-400"
                      : "bg-sky-100 text-sky-700 dark:bg-sky-900/50 dark:text-sky-400"
                  }`}>
                    {athleticsInfo.isHome ? "🏠 Home Game" : "✈️ Away Game"}
                  </span>
                </>
              ) : (
                <span className="text-primary font-medium text-sm bg-primary/10 px-3 py-1 rounded-full">{event.category}</span>
              )}
              {official && (
                <a href={official.url} target="_blank" rel="noopener noreferrer">
                  <Badge className="flex items-center gap-1 bg-blue-600 hover:bg-blue-700 text-white text-xs px-2 py-1 cursor-pointer">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Official Source
                    <ExternalLink className="h-3 w-3 ml-0.5" />
                  </Badge>
                </a>
              )}
            </div>
            <h1 className="text-3xl md:text-5xl font-bold tracking-tight mt-1 mb-4">{event.title}</h1>
            {event.organization && <p className="text-lg text-muted-foreground">Hosted by {event.organization}</p>}
          </div>
          {!athleticsInfo && (
            <div className="prose dark:prose-invert max-w-none whitespace-pre-wrap">
              {event.description}
            </div>
          )}
        </div>
        <div className="w-full md:w-80 space-y-4">
          {athleticsInfo && (
            <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-900/40 dark:bg-amber-950/20">
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center gap-2 mb-1">
                  <Trophy className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  <p className="font-semibold text-sm text-amber-700 dark:text-amber-400 uppercase tracking-wide">Game Details</p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="text-xl mt-0.5">{sportEmoji(athleticsInfo.sport)}</span>
                  <div>
                    <p className="font-medium text-xs text-muted-foreground uppercase tracking-wide">Sport</p>
                    <p className="font-semibold">{athleticsInfo.sport}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Swords className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="font-medium text-xs text-muted-foreground uppercase tracking-wide">Opponent</p>
                    <p className="font-semibold">{athleticsInfo.opponent}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="text-xl mt-0.5">{athleticsInfo.isHome ? "🏠" : "✈️"}</span>
                  <div>
                    <p className="font-medium text-xs text-muted-foreground uppercase tracking-wide">Location Type</p>
                    <p className="font-semibold">{athleticsInfo.isHome ? "Home Game" : "Away Game"}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardContent className="p-6 space-y-4">
              <div className="flex items-start gap-3">
                <Calendar className="h-5 w-5 text-primary mt-0.5" />
                <div>
                  <p className="font-medium">Date</p>
                  <p className="text-sm text-muted-foreground">{format(new Date(event.startDate), 'MMMM d, yyyy')}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="h-5 w-5 text-primary mt-0.5" />
                <div>
                  <p className="font-medium">Time</p>
                  <p className="text-sm text-muted-foreground">{format(new Date(event.startDate), 'h:mm a')}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 text-primary mt-0.5" />
                <div>
                  <p className="font-medium">Location</p>
                  <p className="text-sm text-muted-foreground">{event.location}</p>
                </div>
              </div>
              {official && (
                <div className="pt-2 border-t">
                  <a
                    href={official.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700 font-medium"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    {official.viewLabel}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
