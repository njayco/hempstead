import { mediaUrl } from "@/lib/utils";
import { useListBusinesses, useListCategories } from "@workspace/api-client-react";
import { Link } from "wouter";
import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Building2, Search, MapPin, Star, Clock, Award } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const DAY_INDEX: Record<string, number> = {
  sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6,
};

function parseTime(raw: string): number | null {
  const m = raw.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!m) return null;
  let hour = parseInt(m[1], 10);
  const minute = m[2] ? parseInt(m[2], 10) : 0;
  const ampm = m[3]?.toLowerCase();
  if (ampm === "pm" && hour !== 12) hour += 12;
  if (ampm === "am" && hour === 12) hour = 0;
  return hour * 60 + minute;
}

function dayMatches(dayPart: string, today: number): boolean {
  const part = dayPart.trim().toLowerCase();
  if (part.includes("daily") || part.includes("everyday") || part.includes("every day")) return true;
  const rangeMatch = part.match(/([a-z]{3})[a-z]*\s*[-–]\s*([a-z]{3})[a-z]*/);
  if (rangeMatch) {
    const start = DAY_INDEX[rangeMatch[1]];
    const end = DAY_INDEX[rangeMatch[2]];
    if (start === undefined || end === undefined) return false;
    if (start <= end) return today >= start && today <= end;
    return today >= start || today <= end;
  }
  const single = part.match(/([a-z]{3})/);
  if (single && DAY_INDEX[single[1]] !== undefined) return DAY_INDEX[single[1]] === today;
  return false;
}

function isOpenNow(hours?: string | null): boolean {
  if (!hours) return false;
  const text = hours.toLowerCase();
  if (text.includes("24 hour") || text.includes("24/7") || text.includes("always open")) return true;
  const now = new Date();
  const today = now.getDay();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const segments = hours.split(/[,;]|\n/);
  for (const segment of segments) {
    const timeMatch = segment.match(/(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s*[-–to]+\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/i);
    if (!timeMatch) continue;
    const dayPart = segment.slice(0, timeMatch.index).trim();
    if (dayPart && !dayMatches(dayPart, today)) continue;
    if (!dayPart) {
      // no day specified — assume it applies every day
    }
    const open = parseTime(timeMatch[1]);
    const close = parseTime(timeMatch[2]);
    if (open === null || close === null) continue;
    if (close <= open) {
      // overnight hours
      if (nowMinutes >= open || nowMinutes <= close) return true;
    } else if (nowMinutes >= open && nowMinutes <= close) {
      return true;
    }
  }
  return false;
}

export default function Businesses() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | undefined>(undefined);
  const [location, setLocation] = useState("");
  const [openNowOnly, setOpenNowOnly] = useState(false);
  const [featuredOnly, setFeaturedOnly] = useState(false);

  const { data: businesses, isLoading } = useListBusinesses({
    search: search || undefined,
    category,
    featured: featuredOnly || undefined,
  });
  const { data: categories } = useListCategories();

  const filtered = useMemo(() => {
    if (!businesses) return businesses;
    return businesses.filter((biz) => {
      if (location.trim() && !biz.address?.toLowerCase().includes(location.trim().toLowerCase())) {
        return false;
      }
      if (openNowOnly && !isOpenNow(biz.hours)) return false;
      return true;
    });
  }, [businesses, location, openNowOnly]);

  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Business Directory</h1>
          <p className="text-muted-foreground">Discover local shops, restaurants, and services in Hempstead.</p>
        </div>
        <Link href="/add-business">
          <Button>Add Business</Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Filters</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Search</label>
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input 
                    type="search" 
                    placeholder="Find a business..." 
                    className="pl-9"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Location</label>
                <div className="relative">
                  <MapPin className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder="Street or area..."
                    className="pl-9"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Button
                  variant={openNowOnly ? "secondary" : "outline"}
                  className="w-full justify-start"
                  onClick={() => setOpenNowOnly((v) => !v)}
                >
                  <Clock className="mr-2 h-4 w-4" /> Open Now
                </Button>
                <Button
                  variant={featuredOnly ? "secondary" : "outline"}
                  className="w-full justify-start"
                  onClick={() => setFeaturedOnly((v) => !v)}
                >
                  <Star className="mr-2 h-4 w-4" /> Featured Only
                </Button>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Categories</label>
                <div className="flex flex-col gap-1">
                  <Button 
                    variant={category === undefined ? "secondary" : "ghost"} 
                    className="justify-start h-8 px-2"
                    onClick={() => setCategory(undefined)}
                  >
                    All Categories
                  </Button>
                  {categories?.map((cat) => (
                    <Button 
                      key={cat.name}
                      variant={category === cat.name ? "secondary" : "ghost"} 
                      className="justify-start h-8 px-2"
                      onClick={() => setCategory(cat.name)}
                    >
                      <span className="flex-1 text-left">{cat.name}</span>
                      <span className="text-muted-foreground text-xs">{cat.count}</span>
                    </Button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="md:col-span-3 space-y-4">
          {isLoading ? (
            Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-40 w-full" />)
          ) : filtered?.length === 0 ? (
            <div className="text-center py-12">
              <Building2 className="h-12 w-12 mx-auto text-muted-foreground opacity-20 mb-4" />
              <h3 className="text-lg font-semibold">No businesses found</h3>
              <p className="text-muted-foreground">Try adjusting your filters.</p>
            </div>
          ) : filtered?.map((biz) => (
            <Card key={biz.id} className="overflow-hidden hover:border-primary/50 transition-colors">
              <Link href={`/businesses/${biz.id}`}>
                <div className="flex flex-col sm:flex-row h-full cursor-pointer">
                  <div className="w-full sm:w-48 h-48 sm:h-auto bg-muted relative flex-shrink-0">
                    {biz.imageUrl ? (
                      <img src={mediaUrl(biz.imageUrl)} alt={biz.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Building2 className="h-8 w-8 text-muted-foreground opacity-20" />
                      </div>
                    )}
                    {biz.featured && (
                      <div className="absolute top-2 left-2 bg-primary text-primary-foreground text-xs font-bold px-2 py-1 rounded">
                        Featured
                      </div>
                    )}
                    {biz.chamberSourceId && (
                      <div className="absolute top-2 right-2 bg-amber-600 text-white text-xs font-bold px-2 py-1 rounded flex items-center gap-1">
                        <Award className="h-3 w-3" /> Chamber Member
                      </div>
                    )}
                  </div>
                  <div className="p-6 flex flex-col justify-center flex-1">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <h3 className="text-xl font-bold group-hover:text-primary transition-colors">{biz.name}</h3>
                        <p className="text-sm text-primary font-medium">{biz.category}</p>
                      </div>
                      <div className="flex items-center gap-1 text-sm font-medium bg-secondary/10 text-secondary px-2 py-1 rounded">
                        <Star className="h-3 w-3 fill-current" />
                        {biz.rating.toFixed(1)} ({biz.reviewCount})
                      </div>
                    </div>
                    <p className="text-muted-foreground text-sm line-clamp-2 mb-4">
                      {biz.description}
                    </p>
                    <div className="flex items-center gap-3 flex-wrap">
                      <div className="flex items-center text-sm text-muted-foreground">
                        <MapPin className="h-4 w-4 mr-1" />
                        {biz.address}
                      </div>
                      {biz.chamberSourceId && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                          <Award className="h-3 w-3" /> Chamber Member
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </Link>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
