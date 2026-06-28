import { useListSports } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Trophy, Calendar } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";

export default function Sports() {
  const { data: events, isLoading } = useListSports();

  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Local Sports</h1>
        <p className="text-muted-foreground">Scores, schedules, and league updates.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {isLoading ? (
          Array(6).fill(0).map((_, i) => <Skeleton key={i} className="h-40 w-full" />)
        ) : events?.map((event) => (
          <Card key={event.id} className="hover:border-primary/50 transition-colors">
            <CardContent className="p-6 flex flex-col h-full">
              <div className="flex justify-between items-center mb-4">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{event.sport} {event.league && `• ${event.league}`}</span>
                <span className={`text-xs px-2 py-1 rounded-full font-bold ${
                  event.status === 'live' ? 'bg-destructive/10 text-destructive animate-pulse' : 
                  event.status === 'final' ? 'bg-slate-100 text-slate-600 dark:bg-slate-800' : 
                  'bg-primary/10 text-primary'
                }`}>
                  {event.status === 'live' ? 'LIVE' : event.status === 'final' ? 'FINAL' : 'UPCOMING'}
                </span>
              </div>
              
              <div className="flex-1 flex flex-col justify-center space-y-4">
                <div className="flex justify-between items-center">
                  <span className={`font-semibold text-lg ${event.status === 'final' && event.awayScore != null && event.homeScore != null && event.awayScore > event.homeScore ? 'text-primary font-bold' : ''}`}>
                    {event.awayTeam}
                  </span>
                  {event.awayScore != null && <span className="font-bold text-xl">{event.awayScore}</span>}
                </div>
                <div className="flex justify-between items-center">
                  <span className={`font-semibold text-lg ${event.status === 'final' && event.homeScore != null && event.awayScore != null && event.homeScore > event.awayScore ? 'text-primary font-bold' : ''}`}>
                    {event.homeTeam}
                  </span>
                  {event.homeScore != null && <span className="font-bold text-xl">{event.homeScore}</span>}
                </div>
              </div>
              
              <div className="mt-4 pt-4 border-t flex justify-between items-center text-sm text-muted-foreground">
                <div className="flex items-center">
                  <Calendar className="h-4 w-4 mr-1.5" />
                  {format(new Date(event.date), 'MMM d, h:mm a')}
                </div>
                {event.location && <span className="truncate max-w-[120px]">{event.location}</span>}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
