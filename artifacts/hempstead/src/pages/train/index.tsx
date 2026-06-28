import { useState, useEffect } from "react";
import { departures, arrivals } from "@/data/lirr-schedule";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrainFront, ArrowRight, Clock, Info, AlertTriangle, X } from "lucide-react";
import { format } from "date-fns";
import { useQuery } from "@tanstack/react-query";

type LirrAlert = {
  id: string;
  header: string;
  description: string;
  activePeriods: Array<{ start?: number; end?: number }>;
};

function getMinutesFromMidnight(hour: number, minute: number): number {
  return hour * 60 + minute;
}

function formatTime(hour: number, minute: number): string {
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  return format(date, "h:mm a");
}

function getCountdown(hour: number, minute: number, nowMinutes: number): string {
  const trainMinutes = getMinutesFromMidnight(hour, minute);
  let diff = trainMinutes - nowMinutes;
  if (diff < 0) diff += 24 * 60;
  if (diff === 0) return "Departing now";
  if (diff < 60) return `${diff} min`;
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

type Tab = "departures" | "arrivals";

function LirrAlertsBanner() {
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  const { data } = useQuery<{ alerts: LirrAlert[] }>({
    queryKey: ["lirr-alerts"],
    queryFn: async () => {
      const r = await fetch("/api/lirr-alerts");
      if (!r.ok) throw new Error(`LIRR alerts fetch failed: ${r.status}`);
      return r.json();
    },
    staleTime: 2 * 60 * 1000,
    refetchInterval: 2 * 60 * 1000,
    retry: 1,
  });

  const visibleAlerts = (data?.alerts ?? []).filter((a) => !dismissed.has(a.id));

  if (visibleAlerts.length === 0) return null;

  return (
    <div className="space-y-2 mb-6">
      {visibleAlerts.map((alert) => (
        <div
          key={alert.id}
          className="flex items-start gap-3 px-4 py-3 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-700"
        >
          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            {alert.header && (
              <p className="text-sm font-semibold text-amber-900 dark:text-amber-200 leading-snug">
                {alert.header}
              </p>
            )}
            {alert.description && alert.description !== alert.header && (
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5 leading-relaxed">
                {alert.description}
              </p>
            )}
          </div>
          <button
            onClick={() => setDismissed((prev) => new Set(prev).add(alert.id))}
            className="text-amber-500 hover:text-amber-700 dark:hover:text-amber-300 flex-shrink-0 mt-0.5"
            aria-label="Dismiss alert"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

export default function TrainPage() {
  const [now, setNow] = useState(new Date());
  const [tab, setTab] = useState<Tab>("departures");

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const isOutsideHours = (list: typeof departures) => {
    return list.every((t) => {
      const diff = getMinutesFromMidnight(t.hour, t.minute) - nowMinutes;
      return diff < 0;
    });
  };

  const sortedDepartures = [...departures].sort((a, b) =>
    getMinutesFromMidnight(a.hour, a.minute) - getMinutesFromMidnight(b.hour, b.minute)
  );
  const sortedArrivals = [...arrivals].sort((a, b) =>
    getMinutesFromMidnight(a.hour, a.minute) - getMinutesFromMidnight(b.hour, b.minute)
  );

  const nextDepartureIndex = sortedDepartures.findIndex(
    (t) => getMinutesFromMidnight(t.hour, t.minute) >= nowMinutes
  );
  const nextArrivalIndex = sortedArrivals.findIndex(
    (t) => getMinutesFromMidnight(t.hour, t.minute) >= nowMinutes
  );

  const currentList = tab === "departures" ? sortedDepartures : sortedArrivals;
  const nextIndex = tab === "departures" ? nextDepartureIndex : nextArrivalIndex;

  return (
    <div className="container mx-auto px-4 sm:px-8 py-10 max-w-3xl">
      <div className="flex items-center gap-3 mb-2">
        <div className="p-2 bg-indigo-100 dark:bg-indigo-900 rounded-xl">
          <TrainFront className="h-6 w-6 text-indigo-700 dark:text-indigo-300" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Hempstead LIRR</h1>
          <p className="text-sm text-muted-foreground">
            Hempstead Branch Station · {format(now, "EEEE, MMMM d")}
          </p>
        </div>
      </div>

      <p className="text-xs text-muted-foreground mb-6 flex items-center gap-1.5 border rounded-lg px-3 py-2 bg-muted/40">
        <Info className="h-3.5 w-3.5 flex-shrink-0" />
        Weekday schedule · May 11–Sep 7, 2026 · Verify times at{" "}
        <a href="https://mta.info/lirr" target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground">
          mta.info
        </a>
      </p>

      <LirrAlertsBanner />

      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setTab("departures")}
          className={`flex-1 py-2.5 px-4 rounded-xl font-semibold text-sm transition-colors ${
            tab === "departures"
              ? "bg-indigo-600 text-white shadow-sm"
              : "bg-muted text-muted-foreground hover:bg-muted/80"
          }`}
        >
          ↗ Departures
          <span className="ml-1.5 text-xs opacity-75">to Penn Station</span>
        </button>
        <button
          onClick={() => setTab("arrivals")}
          className={`flex-1 py-2.5 px-4 rounded-xl font-semibold text-sm transition-colors ${
            tab === "arrivals"
              ? "bg-indigo-600 text-white shadow-sm"
              : "bg-muted text-muted-foreground hover:bg-muted/80"
          }`}
        >
          ↙ Arrivals
          <span className="ml-1.5 text-xs opacity-75">from Penn Station</span>
        </button>
      </div>

      {nextIndex === -1 && isOutsideHours(currentList as typeof departures) ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            <TrainFront className="h-10 w-10 mx-auto mb-3 opacity-30" />
            <p className="font-medium">No more service tonight</p>
            <p className="text-sm mt-1">
              Next service starts at{" "}
              <span className="font-semibold text-foreground">
                {formatTime(currentList[0].hour, currentList[0].minute)}
              </span>
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {currentList.map((train, idx) => {
            const trainMinutes = getMinutesFromMidnight(train.hour, train.minute);
            const isPast = trainMinutes < nowMinutes;
            const isNext = idx === nextIndex;
            const minutesAway = trainMinutes - nowMinutes;
            const isImminent = !isPast && minutesAway <= 5;
            const isInMotion =
              tab === "arrivals" && !isPast && minutesAway <= 35 && minutesAway > 0;

            return (
              <div
                key={train.trainNumber}
                id={isNext ? "next-train" : undefined}
                className={`flex items-center gap-4 px-4 py-3 rounded-xl border transition-all ${
                  isPast
                    ? "opacity-35 bg-transparent"
                    : isNext
                    ? "border-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 shadow-sm"
                    : "bg-card hover:bg-muted/30"
                }`}
              >
                <div className="w-14 text-center flex-shrink-0">
                  <p className={`text-base font-bold ${isPast ? "text-muted-foreground" : "text-foreground"}`}>
                    {formatTime(train.hour, train.minute)}
                  </p>
                  <p className="text-xs text-muted-foreground">#{train.trainNumber}</p>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="flex items-center gap-1 text-sm font-medium">
                      {tab === "departures" ? (
                        <>
                          <ArrowRight className="h-3.5 w-3.5 text-indigo-500" />
                          {"destination" in train ? train.destination : ""}
                        </>
                      ) : (
                        <>
                          <span className="text-indigo-500 font-bold text-xs">from</span>
                          {"origin" in train ? train.origin : ""}
                        </>
                      )}
                    </span>
                    {train.isPeak && !isPast && (
                      <Badge variant="secondary" className="text-xs px-1.5 py-0 h-4 bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300">
                        Peak
                      </Badge>
                    )}
                  </div>
                </div>

                <div className="text-right flex-shrink-0">
                  {isPast ? (
                    <span className="text-xs text-muted-foreground">Departed</span>
                  ) : isNext && isImminent ? (
                    <span className="text-xs font-bold text-red-600 dark:text-red-400 animate-pulse">
                      Boarding now
                    </span>
                  ) : isInMotion ? (
                    <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                      En route · {getCountdown(train.hour, train.minute, nowMinutes)}
                    </span>
                  ) : isNext ? (
                    <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
                      {getCountdown(train.hour, train.minute, nowMinutes)}
                    </span>
                  ) : (
                    <span className="text-sm text-muted-foreground">
                      {getCountdown(train.hour, train.minute, nowMinutes)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-8 flex items-center gap-2 text-xs text-muted-foreground">
        <Clock className="h-3.5 w-3.5" />
        <span>Updated at {format(now, "h:mm a")} · refreshes every 30 seconds</span>
      </div>
    </div>
  );
}
