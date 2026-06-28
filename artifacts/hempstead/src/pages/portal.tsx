import { useGetMe, useGetRewardsDashboard, useGetHomeSummary, getGetRewardsDashboardQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { Trophy, ArrowRight, Gift, Calendar, Building2, MapPin, CloudAlert, ShieldAlert } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { useQuery } from "@tanstack/react-query";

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
};

export default function Portal() {
  const { data: me, isLoading: meLoading } = useGetMe();
  const { data: rewardsData, isLoading: rewardsLoading } = useGetRewardsDashboard({ query: { enabled: !!me, queryKey: getGetRewardsDashboardQueryKey() } });
  const { data: homeData, isLoading: homeLoading } = useGetHomeSummary();

  const { data: weather } = useQuery<WeatherData>({
    queryKey: ["weather"],
    queryFn: async () => {
      const r = await fetch("/api/weather");
      if (!r.ok) throw new Error(`Weather fetch failed: ${r.status}`);
      return r.json();
    },
    staleTime: 15 * 60 * 1000,
    retry: 1,
  });

  const weatherAlerts = weather?.alerts ?? [];

  if (meLoading) {
    return (
      <div className="container mx-auto px-4 py-8 space-y-8">
        <Skeleton className="h-12 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full md:col-span-2" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen">
      {/* NWS Weather Alerts Banner — safety-critical, shown at very top */}
      {weatherAlerts.length > 0 && (
        <div className="bg-destructive text-destructive-foreground px-4 py-3 space-y-1.5">
          {weatherAlerts.map((alert, i) => (
            <div key={i} className="container mx-auto flex items-start gap-3">
              <CloudAlert className="h-5 w-5 flex-shrink-0 mt-0.5" />
              <p className="font-medium text-sm md:text-base">
                <span className="font-bold uppercase mr-2">{alert.event}:</span>
                {alert.headline}
              </p>
            </div>
          ))}
        </div>
      )}

      <div className="container mx-auto px-4 sm:px-8 py-8 md:py-12 space-y-10">
        {/* Header with current weather pill */}
        <div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-2">
            Welcome back, {me?.name?.split(' ')[0]} 👋
          </h1>
          <div className="flex flex-wrap items-center gap-3 mt-3">
            <p className="text-muted-foreground text-lg">Here's what's happening in Hempstead today.</p>
            {weather?.current && (
              <span className="inline-flex items-center gap-2 bg-primary/10 text-primary text-sm font-medium px-3 py-1 rounded-full border border-primary/20">
                <span className="text-base leading-none">{weather.current.emoji}</span>
                <span>{weather.current.temperature}°F · {weather.current.label}</span>
              </span>
            )}
          </div>
        </div>

        {/* 7-Day Forecast — horizontal scroll on mobile */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold tracking-tight">7-Day Forecast</h2>
            <span className="text-xs text-muted-foreground">Hempstead, NY</span>
          </div>

          {!weather ? (
            <div className="flex gap-3 overflow-x-auto pb-2">
              {Array(7).fill(0).map((_, i) => (
                <Skeleton key={i} className="h-32 w-24 flex-shrink-0 rounded-xl" />
              ))}
            </div>
          ) : weather.forecast.length === 0 ? (
            <p className="text-muted-foreground text-sm">Forecast unavailable.</p>
          ) : (
            <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-7">
              {weather.forecast.map((day, i) => {
                const date = new Date(day.date + "T12:00:00");
                const dayLabel = i === 0 ? "Today" : format(date, "EEE");
                return (
                  <Card
                    key={day.date}
                    className={`flex-shrink-0 w-24 sm:w-auto text-center ${i === 0 ? "border-primary/40 bg-primary/5" : ""}`}
                  >
                    <CardContent className="p-3 flex flex-col items-center gap-1.5">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{dayLabel}</p>
                      <p className="text-xs text-muted-foreground">{format(date, "MMM d")}</p>
                      <span className="text-2xl leading-none" role="img" aria-label={day.label}>{day.emoji}</span>
                      <p className="text-xs font-medium text-foreground leading-tight text-center">{day.label}</p>
                      <div className="flex items-center gap-1 text-sm font-bold">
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

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {/* Profile & Points Card */}
          <Card className="bg-gradient-to-br from-primary to-primary/80 text-primary-foreground border-none shadow-md overflow-hidden relative">
            <div className="absolute right-0 top-0 opacity-10">
              <Trophy className="h-48 w-48 -mr-10 -mt-10" />
            </div>
            <CardHeader>
              <CardTitle className="text-primary-foreground">Community Points</CardTitle>
              <CardDescription className="text-primary-foreground/80">Earn points by participating in local events</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-baseline gap-2">
                <span className="text-5xl font-black">{rewardsData?.points ?? 0}</span>
                <span className="text-primary-foreground/80 font-medium">pts</span>
              </div>
              
              <Link href="/rewards">
                <Button variant="secondary" className="w-full bg-white text-primary hover:bg-white/90">
                  <Gift className="mr-2 h-4 w-4" /> View Rewards
                </Button>
              </Link>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card className="md:col-span-2 border-border shadow-sm">
            <CardHeader>
              <CardTitle>Quick Links</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <QuickLink href="/events" icon={Calendar} label="Find Events" />
              <QuickLink href="/businesses" icon={Building2} label="Local Shops" />
              <QuickLink href="/alerts" icon={ShieldAlert} label="Village Alerts" />
              <QuickLink href="/groups" icon={Trophy} label="Join Groups" />
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Recommended Events */}
          <section>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold tracking-tight">Recommended For You</h2>
              <Link href="/events" className="text-sm font-medium text-primary hover:underline">View all</Link>
            </div>
            
            <div className="space-y-4">
              {homeLoading ? (
                Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)
              ) : homeData?.upcomingEvents?.slice(0, 3).map((event) => (
                <Link key={event.id} href={`/events/${event.id}`}>
                  <Card className="hover:border-primary/50 transition-colors cursor-pointer shadow-sm">
                    <CardContent className="p-4 flex gap-4 items-center">
                      <div className="flex flex-col items-center justify-center bg-muted rounded-lg w-16 h-16 flex-shrink-0 text-center">
                        <span className="text-xs font-bold text-destructive uppercase">{format(new Date(event.startDate), 'MMM')}</span>
                        <span className="text-xl font-black text-foreground leading-none">{format(new Date(event.startDate), 'd')}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-base truncate">{event.title}</h4>
                        <p className="text-sm text-muted-foreground truncate">{event.location}</p>
                      </div>
                      <ArrowRight className="h-5 w-5 text-muted-foreground" />
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </section>

          {/* Recent Activity */}
          <section>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold tracking-tight">Recent Activity</h2>
              <Link href="/rewards" className="text-sm font-medium text-primary hover:underline">Full history</Link>
            </div>

            <Card className="shadow-sm">
              <CardContent className="p-0">
                {rewardsLoading ? (
                  <div className="p-6 space-y-4">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                  </div>
                ) : rewardsData?.activities && rewardsData.activities.length > 0 ? (
                  <div className="divide-y divide-border">
                    {rewardsData.activities.slice(0, 5).map((activity) => (
                      <div key={activity.id} className="flex items-center justify-between p-4">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-full bg-secondary/10 flex items-center justify-center">
                            <Trophy className="h-4 w-4 text-secondary" />
                          </div>
                          <div>
                            <p className="font-medium text-sm">{activity.action}</p>
                            <p className="text-xs text-muted-foreground">{format(new Date(activity.createdAt), 'MMM d, yyyy')}</p>
                          </div>
                        </div>
                        <span className="font-bold text-secondary text-sm">+{activity.points}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-8 text-center text-muted-foreground">
                    <p>No recent activity. Attend an event to earn points!</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </section>
        </div>
      </div>
    </div>
  );
}

function QuickLink({ href, icon: Icon, label }: { href: string, icon: any, label: string }) {
  return (
    <Link href={href}>
      <Button variant="outline" className="w-full h-24 flex flex-col items-center justify-center gap-2 hover:border-primary hover:bg-slate-50 dark:hover:bg-slate-900 border-border">
        <Icon className="h-6 w-6 text-primary" />
        <span className="text-sm font-medium">{label}</span>
      </Button>
    </Link>
  );
}
