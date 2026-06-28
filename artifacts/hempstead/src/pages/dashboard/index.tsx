import { useState } from "react";
import {
  useGetMe,
  useListBusinesses,
  useGetBusinessDashboard,
  useCreatePromotion,
  useUpdatePromotion,
  useDeletePromotion,
  getListBusinessesQueryKey,
  getGetBusinessDashboardQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Eye, MapPin, MessageSquare, Star, ShoppingBag, Megaphone, Trash2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

export default function BusinessDashboard() {
  const { data: me } = useGetMe();
  const { data: businesses, isLoading: bizLoading } = useListBusinesses(
    { ownerId: me?.id },
    { query: { enabled: !!me?.id, queryKey: getListBusinessesQueryKey({ ownerId: me?.id }) } },
  );
  
  // For demo, we just pick the first business if they have one
  const primaryBusiness = businesses?.[0];
  const { data: dashboard, isLoading: dashLoading } = useGetBusinessDashboard(
    primaryBusiness?.id ?? 0, 
    { query: { enabled: !!primaryBusiness?.id, queryKey: getGetBusinessDashboardQueryKey(primaryBusiness?.id ?? 0) } }
  );

  if (bizLoading || (primaryBusiness && dashLoading)) {
    return <div className="container mx-auto px-4 py-8"><Skeleton className="h-[400px] w-full" /></div>;
  }

  if (!businesses || businesses.length === 0) {
    return (
      <div className="container mx-auto px-4 py-16 text-center max-w-md">
        <div className="bg-muted w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6">
          <Building2 className="h-10 w-10 text-muted-foreground" />
        </div>
        <h2 className="text-2xl font-bold mb-2">No Businesses Yet</h2>
        <p className="text-muted-foreground mb-8">You haven't claimed or added any businesses to your account yet.</p>
        <Link href="/add-business">
          <Button size="lg" className="w-full">Add Your Business</Button>
        </Link>
      </div>
    );
  }

  if (!primaryBusiness) return null;

  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">Business Dashboard</h1>
            <Badge variant={dashboard?.plan && dashboard.plan !== "free" ? "default" : "secondary"} className="capitalize">
              {dashboard?.plan ?? "free"} plan
            </Badge>
          </div>
          <p className="text-muted-foreground">Manage your presence on Hempstead.co.</p>
        </div>
        <div className="flex items-center gap-4">
          <Link href={`/businesses/${primaryBusiness.id}`}>
            <Button variant="outline">View Public Profile</Button>
          </Link>
          <Link href="/plans">
            <Button>Upgrade Plan</Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
        <MetricCard title="Profile Views" value={dashboard?.profileViews ?? 0} icon={Eye} />
        <MetricCard title="Planned Visits" value={dashboard?.plannedVisits ?? 0} icon={MapPin} />
        <MetricCard title="Check-ins" value={dashboard?.checkIns ?? 0} icon={ShoppingBag} />
        <MetricCard title="Purchases" value={dashboard?.purchases ?? 0} icon={ShoppingBag} />
        <MetricCard title="New Leads" value={dashboard?.leads ?? 0} icon={MessageSquare} />
        <MetricCard title="Avg Rating" value={dashboard?.avgRating.toFixed(1) ?? "0.0"} icon={Star} subtitle={`${dashboard?.reviewCount ?? 0} reviews`} />
      </div>

      <PromotionsPanel businessId={primaryBusiness.id} promotions={dashboard?.promotions ?? []} />


      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Customer Intent</CardTitle>
            <CardDescription>What people do when they visit your profile</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {dashboard?.intentBreakdown?.map((intent) => (
                <div key={intent.type} className="flex items-center">
                  <div className="w-32 font-medium capitalize">{intent.type.replace('_', ' ')}</div>
                  <div className="flex-1 h-4 bg-muted rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-primary" 
                      style={{ width: `${Math.max(5, (intent.count / Math.max(1, dashboard.profileViews)) * 100)}%` }} 
                    />
                  </div>
                  <div className="w-12 text-right text-sm text-muted-foreground">{intent.count}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Reviews</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {dashboard?.recentReviews?.length ? dashboard.recentReviews.map(review => (
              <div key={review.id} className="space-y-2 border-b pb-4 last:border-0 last:pb-0">
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-sm">{review.authorName}</span>
                  <div className="flex text-secondary">
                    {Array(review.rating).fill(0).map((_, i) => <Star key={i} className="h-3 w-3 fill-current" />)}
                  </div>
                </div>
                <p className="text-sm text-muted-foreground line-clamp-2">{review.comment}</p>
                {!review.ownerResponse && (
                  <Button variant="link" className="px-0 h-auto text-xs">Reply to review</Button>
                )}
              </div>
            )) : (
              <div className="text-center text-sm text-muted-foreground py-4">No reviews yet</div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function PromotionsPanel({ businessId, promotions }: { businessId: number; promotions: { id: number; title: string; description: string; active: boolean }[] }) {
  const queryClient = useQueryClient();
  const createPromotion = useCreatePromotion();
  const updatePromotion = useUpdatePromotion();
  const deletePromotion = useDeletePromotion();
  const [form, setForm] = useState({ title: "", description: "" });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getGetBusinessDashboardQueryKey(businessId) });

  const handleCreate = () => {
    if (!form.title.trim() || !form.description.trim()) {
      toast.error("Title and description are required.");
      return;
    }
    createPromotion.mutate(
      { id: businessId, data: { title: form.title.trim(), description: form.description.trim() } },
      {
        onSuccess: () => {
          toast.success("Promotion created");
          setForm({ title: "", description: "" });
          invalidate();
        },
        onError: () => toast.error("Failed to create promotion"),
      },
    );
  };

  const toggle = (id: number, active: boolean) => {
    updatePromotion.mutate(
      { id, data: { active } },
      {
        onSuccess: () => {
          toast.success(active ? "Promotion activated" : "Promotion paused");
          invalidate();
        },
        onError: () => toast.error("Failed to update promotion"),
      },
    );
  };

  const remove = (id: number) => {
    deletePromotion.mutate(
      { id },
      {
        onSuccess: () => {
          toast.success("Promotion deleted");
          invalidate();
        },
        onError: () => toast.error("Failed to delete promotion"),
      },
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Megaphone className="h-5 w-5" /> Promotions
        </CardTitle>
        <CardDescription>Create and manage special offers for your customers.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="promo-title">Title</Label>
            <Input id="promo-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. 10% off this week" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="promo-desc">Description</Label>
            <Textarea id="promo-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <Button onClick={handleCreate} disabled={createPromotion.isPending}>
            {createPromotion.isPending ? "Creating..." : "Create Promotion"}
          </Button>
        </div>

        <div className="space-y-3">
          {promotions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No promotions yet.</p>
          ) : (
            promotions.map((promo) => (
              <div key={promo.id} className="border rounded-md p-4 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium truncate">{promo.title}</p>
                    <Badge variant={promo.active ? "default" : "secondary"}>{promo.active ? "Active" : "Paused"}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2">{promo.description}</p>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <Switch checked={promo.active} onCheckedChange={(checked) => toggle(promo.id, checked)} />
                  <Button size="icon" variant="ghost" onClick={() => remove(promo.id)} disabled={deletePromotion.isPending}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function MetricCard({ title, value, icon: Icon, trend, subtitle }: { title: string, value: string | number, icon: any, trend?: string, subtitle?: string }) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between space-y-0 pb-2">
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <Icon className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="flex flex-col">
          <div className="text-2xl font-bold">{value}</div>
          {trend && <p className="text-xs text-secondary font-medium mt-1">{trend} from last month</p>}
          {subtitle && <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>}
        </div>
      </CardContent>
    </Card>
  );
}

import { Building2 } from "lucide-react";
