import { mediaUrl } from "@/lib/utils";
import { useGetHomeSummary } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { ArrowRight, Building2, Calendar, Newspaper, ShieldAlert, Users, Briefcase, GraduationCap, CloudAlert, Trophy, TrainFront, Info, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { useQuery } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { departures, arrivals } from "@/data/lirr-schedule";

type WeatherAlert = {
  event: string;
  severity: string;
  headline: string;
};

type ForecastDay = {
  date: string;
  weathercode: number;
  label: string;
  emoji: string;
  tempMax: number;
  tempMin: number;
  precipitationChance: number;
};

type WeatherData = {
  current: {
    temperature: number;
    weathercode: number;
    label: string;
    emoji: string;
  };
  forecast: ForecastDay[];
  alerts: WeatherAlert[];
  cachedAt?: number;
  isStale?: boolean;
};

export default function Home() {
  const { data: summary, isLoading } = useGetHomeSummary();

  const { data: weather, isError: weatherError } = useQuery<WeatherData>({
    queryKey: ["weather"],
    queryFn: async () => {
      const r = await fetch("/api/weather");
      if (!r.ok) throw new Error(`Weather fetch failed: ${r.status}`);
      return r.json();
    },
    staleTime: 30 * 60 * 1000,
    retry: 1,
  });

  const systemAlerts = summary?.activeAlerts ?? [];
  const weatherAlerts = weather?.alerts ?? [];
  const hasAnyAlert = systemAlerts.length > 0 || weatherAlerts.length > 0;

  return (
    <div className="flex flex-col min-h-screen">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-primary text-primary-foreground py-20 lg:py-32">
        <div className="absolute inset-0 bg-[url('/hempstead-hero.jpg')] opacity-10 bg-cover bg-center" />
        <div className="absolute inset-0 bg-gradient-to-t from-primary to-transparent" />

        <div className="container relative z-10 mx-auto px-4 sm:px-8 text-center max-w-4xl">
          {weather?.current && (
            <div className="flex items-center justify-center gap-2 mb-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <span className="inline-flex items-center gap-2 bg-white/15 backdrop-blur-sm text-primary-foreground/90 text-sm font-medium px-4 py-1.5 rounded-full border border-white/20">
                <span className="text-base leading-none">{weather.current.emoji}</span>
                <span>{weather.current.temperature}°F · {weather.current.label}</span>
                <span className="text-primary-foreground/50">·</span>
                <span className="text-primary-foreground/70 text-xs">Hempstead, NY</span>
              </span>
            </div>
          )}
          <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold tracking-tight mb-6 animate-in fade-in slide-in-from-bottom-8 duration-700">
            One Community. One App.<br className="hidden sm:block" /> <span className="text-secondary">Everything Hempstead.</span>
          </h1>
          <p className="text-lg md:text-xl text-primary-foreground/80 mb-10 max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-8 duration-700 delay-150">
            The official community super-app for the Village of Hempstead.
            Connect with local businesses, discover events, and stay informed.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-300">
            <Link href="/sign-up">
              <Button size="lg" className="w-full sm:w-auto bg-secondary text-secondary-foreground hover:bg-secondary/90 text-lg px-8">
                Join the Community
              </Button>
            </Link>
            <Link href="/businesses">
              <Button size="lg" variant="outline" className="w-full sm:w-auto bg-white/10 text-white border-white/20 hover:bg-white/20 text-lg px-8">
                Explore Directory
              </Button>
            </Link>
            <Link href="/events">
              <Button size="lg" variant="outline" className="w-full sm:w-auto bg-white/10 text-white border-white/20 hover:bg-white/20 text-lg px-8">
                What's Happening
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Alerts Banner — system alerts + NWS weather alerts */}
      {hasAnyAlert && (
        <div className="bg-destructive text-destructive-foreground px-4 py-3 space-y-1.5">
          {systemAlerts.length > 0 && (
            <div className="container mx-auto flex items-center gap-3 justify-center">
              <ShieldAlert className="h-5 w-5 flex-shrink-0" />
              <p className="font-medium text-sm md:text-base text-center">
                <span className="font-bold uppercase mr-2">{systemAlerts[0].severity}:</span>
                {systemAlerts[0].title}
              </p>
              <Link href="/alerts" className="underline ml-2 text-sm whitespace-nowrap hover:text-white/80">View all</Link>
            </div>
          )}
          {weatherAlerts.map((alert, i) => (
            <div key={i} className="container mx-auto flex items-center gap-3 justify-center">
              <CloudAlert className="h-5 w-5 flex-shrink-0" />
              <p className="font-medium text-sm md:text-base text-center">
                <span className="font-bold uppercase mr-2">{alert.event}:</span>
                {alert.headline}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Modules Grid */}
      <section className="py-16 bg-slate-50 dark:bg-background">
        <div className="container mx-auto px-4 sm:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
            <ModuleCard href="/businesses" icon={Building2} title="Directory" count={summary?.businessCount} color="bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300" />
            <ModuleCard href="/events" icon={Calendar} title="Events" count={summary?.eventCount} color="bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300" />
            <ModuleCard href="/news" icon={Newspaper} title="Local News" count={summary?.newsCount} color="bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300" />
            <ModuleCard href="/groups" icon={Users} title="Groups" count={summary?.groupCount} color="bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300" />
            <ModuleCard href="/jobs" icon={Briefcase} title="Jobs Hub" count={summary?.jobCount} color="bg-teal-100 text-teal-700 dark:bg-teal-900 dark:text-teal-300" />
            <ModuleCard href="/schools" icon={GraduationCap} title="Schools" color="bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300" />
            <ModuleCard href="/sports" icon={Trophy} title="Sports" color="bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300" />
            <ModuleCard href="/train" icon={TrainFront} title="Train" color="bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300" />
          </div>
        </div>
      </section>

      <div className="container mx-auto px-4 sm:px-8 py-16 space-y-24">
        {/* Featured Businesses */}
        <section>
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-3xl font-bold tracking-tight">Featured Businesses</h2>
            <Link href="/businesses" className="hidden sm:flex items-center text-primary hover:underline font-medium">
              View Directory <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {isLoading ? (
              Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-[300px] w-full rounded-xl" />)
            ) : summary?.featuredBusinesses?.map((biz) => (
              <Card key={biz.id} className="overflow-hidden hover:shadow-lg transition-all group">
                <div className="h-48 overflow-hidden bg-muted relative">
                  {biz.imageUrl ? (
                    <img src={mediaUrl(biz.imageUrl)} alt={biz.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                      <Building2 className="h-12 w-12 opacity-20" />
                    </div>
                  )}
                  {biz.plan !== 'free' && (
                    <div className="absolute top-4 right-4 bg-primary text-primary-foreground text-xs font-bold px-2 py-1 rounded">
                      Featured
                    </div>
                  )}
                </div>
                <CardHeader>
                  <CardTitle className="truncate">{biz.name}</CardTitle>
                  <CardDescription>{biz.category}</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground line-clamp-2">{biz.description}</p>
                </CardContent>
                <CardFooter>
                  <Link href={`/businesses/${biz.id}`} className="w-full">
                    <Button variant="outline" className="w-full">View Profile</Button>
                  </Link>
                </CardFooter>
              </Card>
            ))}
          </div>
          <div className="mt-6 sm:hidden text-center">
            <Link href="/businesses">
              <Button variant="ghost" className="w-full text-primary">View all businesses</Button>
            </Link>
          </div>
        </section>

        {/* Upcoming Events & Latest News Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16">
          <section>
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-3xl font-bold tracking-tight">Upcoming Events</h2>
              <Link href="/events" className="text-primary hover:underline font-medium flex items-center">
                All Events <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </div>

            <div className="space-y-4">
              {isLoading ? (
                Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-lg" />)
              ) : summary?.upcomingEvents?.map((event) => (
                <Link key={event.id} href={`/events/${event.id}`}>
                  <div className="flex gap-4 p-4 rounded-xl border bg-card hover:border-primary/50 transition-colors group cursor-pointer">
                    <div className="flex flex-col items-center justify-center bg-muted rounded-lg w-16 h-16 flex-shrink-0 text-center">
                      <span className="text-xs font-bold text-destructive uppercase">{format(new Date(event.startDate), 'MMM')}</span>
                      <span className="text-2xl font-black text-foreground leading-none">{format(new Date(event.startDate), 'd')}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-base truncate group-hover:text-primary transition-colors">{event.title}</h3>
                      <p className="text-sm text-muted-foreground truncate">{event.location}</p>
                      <p className="text-xs text-muted-foreground mt-1 inline-block bg-secondary/10 text-secondary px-2 py-0.5 rounded">{event.category}</p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          <section>
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-3xl font-bold tracking-tight">Latest News</h2>
              <Link href="/news" className="text-primary hover:underline font-medium flex items-center">
                All News <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </div>

            <div className="space-y-6">
              {isLoading ? (
                Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-32 w-full rounded-lg" />)
              ) : summary?.latestNews?.map((news) => (
                <Link key={news.id} href={`/news/${news.id}`}>
                  <div className="flex flex-col sm:flex-row gap-4 group cursor-pointer">
                    {news.imageUrl && (
                      <div className="w-full sm:w-32 h-40 sm:h-24 flex-shrink-0 overflow-hidden rounded-lg">
                        <img src={mediaUrl(news.imageUrl)} alt={news.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-muted-foreground mb-1">{format(new Date(news.publishedAt), 'MMMM d, yyyy')} • {news.category}</p>
                      <h3 className="font-bold text-lg leading-tight mb-2 group-hover:text-primary transition-colors line-clamp-2">{news.title}</h3>
                      <p className="text-sm text-muted-foreground line-clamp-2">{news.summary}</p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </div>

        {/* LIRR Train Schedule */}
        <LIRRWidget />

        {/* 7-Day Weather Forecast */}
        <section>
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-3xl font-bold tracking-tight">Weather in Hempstead</h2>
            {weather && (() => {
              const ageMs = Date.now() - (weather.cachedAt ?? Date.now());
              const ageMin = Math.round(ageMs / 60_000);
              const showStale = weather.isStale || ageMs > 30 * 60_000;
              return showStale ? (
                <span className="text-xs text-amber-600 dark:text-amber-400 font-medium bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 px-2.5 py-1 rounded-full">
                  as of {ageMin} min ago
                </span>
              ) : (
                <span className="text-sm text-muted-foreground hidden sm:block">Updated every 15 min</span>
              );
            })()}
          </div>

          {weatherError ? (
            <p className="text-muted-foreground text-sm">Weather data is temporarily unavailable.</p>
          ) : !weather ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {Array(7).fill(0).map((_, i) => (
                <Skeleton key={i} className="h-36 w-full rounded-xl" />
              ))}
            </div>
          ) : weather.forecast.length === 0 ? (
            <p className="text-muted-foreground text-sm">Weather data is temporarily unavailable.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {weather.forecast.map((day, i) => {
                const date = new Date(day.date + "T12:00:00");
                const dayLabel = i === 0 ? "Today" : format(date, "EEE");
                return (
                  <Card key={day.date} className={`text-center ${i === 0 ? "border-primary/40 bg-primary/5" : ""}`}>
                    <CardContent className="p-4 flex flex-col items-center gap-2">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{dayLabel}</p>
                      <p className="text-xs text-muted-foreground">{format(date, "MMM d")}</p>
                      <span className="text-3xl leading-none" role="img" aria-label={day.label}>{day.emoji}</span>
                      <p className="text-xs font-medium text-foreground leading-tight">{day.label}</p>
                      <div className="flex items-center gap-1.5 text-sm font-bold">
                        <span>{day.tempMax}°</span>
                        <span className="text-muted-foreground font-normal">/</span>
                        <span className="text-muted-foreground font-normal">{day.tempMin}°</span>
                      </div>
                      <p className="text-xs text-blue-500 font-medium">💧 {day.precipitationChance}%</p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function getMinutes(hour: number, minute: number) {
  return hour * 60 + minute;
}

function formatTrainTime(hour: number, minute: number): string {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  return format(d, "h:mm a");
}

function countdown(hour: number, minute: number, nowMinutes: number): string {
  const trainMins = getMinutes(hour, minute);
  let diff = trainMins - nowMinutes;
  if (diff < 0) diff += 24 * 60;
  if (diff === 0) return "now";
  if (diff < 60) return `${diff} min`;
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

type LirrAlert = {
  id: string;
  header: string;
  description: string;
};

function LIRRWidget() {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const { data: alertsData } = useQuery<{ alerts: LirrAlert[] }>({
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

  const lirrAlerts = alertsData?.alerts ?? [];

  const nowMins = now.getHours() * 60 + now.getMinutes();

  const nextDepartures = departures
    .filter((t) => getMinutes(t.hour, t.minute) >= nowMins)
    .sort((a, b) => getMinutes(a.hour, a.minute) - getMinutes(b.hour, b.minute))
    .slice(0, 4);

  const nextArrivals = arrivals
    .filter((t) => getMinutes(t.hour, t.minute) >= nowMins)
    .sort((a, b) => getMinutes(a.hour, a.minute) - getMinutes(b.hour, b.minute))
    .slice(0, 4);

  const firstDep = [...departures]
    .sort((a, b) => getMinutes(a.hour, a.minute) - getMinutes(b.hour, b.minute))[0];
  const firstArr = [...arrivals]
    .sort((a, b) => getMinutes(a.hour, a.minute) - getMinutes(b.hour, b.minute))[0];

  return (
    <section>
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-3xl font-bold tracking-tight">Hempstead LIRR</h2>
        <Link href="/train" className="hidden sm:flex items-center text-primary hover:underline font-medium">
          Full Schedule <ArrowRight className="ml-2 h-4 w-4" />
        </Link>
      </div>

      {lirrAlerts.length > 0 && (
        <div className="mb-4 space-y-2">
          {lirrAlerts.slice(0, 2).map((alert) => (
            <div
              key={alert.id}
              className="flex items-start gap-2.5 px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-700"
            >
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-amber-900 dark:text-amber-200 leading-snug">
                <span className="font-semibold">Service Alert: </span>
                {alert.header}
              </p>
            </div>
          ))}
          {lirrAlerts.length > 2 && (
            <Link href="/train" className="text-xs text-amber-700 dark:text-amber-400 hover:underline ml-1">
              +{lirrAlerts.length - 2} more alert{lirrAlerts.length - 2 > 1 ? "s" : ""} — View all
            </Link>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="border-indigo-200 dark:border-indigo-800">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <span className="text-lg">↗</span> Departures
              <span className="text-xs font-normal text-muted-foreground">Hempstead → Penn Station</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pt-0">
            {nextDepartures.length === 0 ? (
              <p className="text-sm text-muted-foreground py-2">
                Next service at {formatTrainTime(firstDep.hour, firstDep.minute)}
              </p>
            ) : (
              nextDepartures.map((t, i) => (
                <div key={t.trainNumber} className={`flex items-center justify-between py-2 ${i < nextDepartures.length - 1 ? "border-b" : ""}`}>
                  <div className="flex items-center gap-3">
                    <div className={`w-2 h-2 rounded-full ${i === 0 ? "bg-indigo-500" : "bg-muted-foreground/30"}`} />
                    <div>
                      <span className="font-semibold text-sm">{formatTrainTime(t.hour, t.minute)}</span>
                      <span className="text-xs text-muted-foreground ml-2">#{t.trainNumber}</span>
                    </div>
                  </div>
                  <span className={`text-sm font-medium ${i === 0 ? "text-indigo-600 dark:text-indigo-400" : "text-muted-foreground"}`}>
                    {countdown(t.hour, t.minute, nowMins)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-indigo-200 dark:border-indigo-800">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <span className="text-lg">↙</span> Arrivals
              <span className="text-xs font-normal text-muted-foreground">Penn Station → Hempstead</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pt-0">
            {nextArrivals.length === 0 ? (
              <p className="text-sm text-muted-foreground py-2">
                Next service at {formatTrainTime(firstArr.hour, firstArr.minute)}
              </p>
            ) : (
              nextArrivals.map((t, i) => {
                const minsAway = getMinutes(t.hour, t.minute) - nowMins;
                const isEnRoute = minsAway > 0 && minsAway <= 35;
                return (
                  <div key={t.trainNumber} className={`flex items-center justify-between py-2 ${i < nextArrivals.length - 1 ? "border-b" : ""}`}>
                    <div className="flex items-center gap-3">
                      <div className={`w-2 h-2 rounded-full ${i === 0 ? "bg-indigo-500" : "bg-muted-foreground/30"}`} />
                      <div>
                        <span className="font-semibold text-sm">{formatTrainTime(t.hour, t.minute)}</span>
                        <span className="text-xs text-muted-foreground ml-2">#{t.trainNumber}</span>
                      </div>
                    </div>
                    <span className={`text-sm font-medium ${isEnRoute ? "text-blue-600 dark:text-blue-400" : i === 0 ? "text-indigo-600 dark:text-indigo-400" : "text-muted-foreground"}`}>
                      {isEnRoute ? "En route" : countdown(t.hour, t.minute, nowMins)}
                    </span>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Info className="h-3.5 w-3.5 flex-shrink-0" />
        <span>Weekday schedule · May 11–Sep 7, 2026 · Verify with mta.info</span>
      </div>

      <div className="mt-4 sm:hidden text-center">
        <Link href="/train">
          <Button variant="ghost" className="w-full text-primary">View full schedule</Button>
        </Link>
      </div>
    </section>
  );
}

function ModuleCard({ href, icon: Icon, title, count, color }: { href: string, icon: any, title: string, count?: number, color: string }) {
  return (
    <Link href={href}>
      <Card className="hover:border-primary/50 transition-colors cursor-pointer hover:shadow-md h-full">
        <CardContent className="p-6 flex flex-col items-center text-center justify-center h-full">
          <div className={`p-4 rounded-2xl mb-4 ${color}`}>
            <Icon className="h-8 w-8" />
          </div>
          <h3 className="font-bold text-lg">{title}</h3>
          {count !== undefined && (
            <p className="text-sm text-muted-foreground mt-1">{count} active</p>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}
