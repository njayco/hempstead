import { useState } from "react";
import {
  useGetAdminSummary,
  useListUsers,
  useAdminUpdateUser,
  useListEvents,
  useUpdateEvent,
  useListNews,
  useCreateNews,
  useUpdateNews,
  useListAlerts,
  useCreateAlert,
  useUpdateAlert,
  useListBusinesses,
  useUpdateBusiness,
  useListJobs,
  useCreateJob,
  useListSponsors,
  useCreateSponsor,
  useUpdateSponsor,
  useDeleteSponsor,
  useListReports,
  useUpdateReport,
  useSyncVillageEvents,
  useSyncLibraryEvents,
  useSyncHpsEvents,
  useSyncChamber,
  useGetVillageSyncHistory,
  getListUsersQueryKey,
  getListEventsQueryKey,
  getListNewsQueryKey,
  getListAlertsQueryKey,
  getListBusinessesQueryKey,
  getListJobsQueryKey,
  getListSponsorsQueryKey,
  getListReportsQueryKey,
  getGetAdminSummaryQueryKey,
  getGetVillageSyncHistoryQueryKey,
  type VillageSyncStatus,
  type ChamberSyncStatus,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Users, Building2, Calendar, Newspaper, Briefcase, AlertTriangle, Users2, ShieldCheck, Check, X, Star, Megaphone, Flag, Trash2, CreditCard, RefreshCw, CheckCircle2, XCircle, Clock } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { mediaUrl } from "@/lib/utils";
import { getOfficialSource } from "@/lib/events";

type Severity = "info" | "warning" | "emergency";

export default function AdminDashboard() {
  const { data: summary, isLoading } = useGetAdminSummary();
  const queryClient = useQueryClient();

  if (isLoading) return <div className="container mx-auto p-8"><Skeleton className="h-[400px] w-full" /></div>;

  const stats = [
    { label: "Total Users", value: summary?.userCount, icon: Users },
    { label: "Businesses", value: summary?.businessCount, icon: Building2 },
    { label: "Claimed Businesses", value: summary?.claimedBusinessCount, icon: ShieldCheck },
    { label: "Pending Events", value: summary?.pendingEvents, icon: Calendar },
    { label: "News Articles", value: summary?.newsCount, icon: Newspaper },
    { label: "Jobs", value: summary?.jobCount, icon: Briefcase },
    { label: "Active Alerts", value: summary?.activeAlerts, icon: AlertTriangle },
    { label: "Groups", value: summary?.groupCount, icon: Users2 },
  ];

  const tabTriggerClass = "data-[state=active]:shadow-none data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-0 pb-2";

  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
        <p className="text-muted-foreground">Platform overview and management.</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((stat, i) => (
          <Card key={i}>
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">{stat.label}</CardTitle>
              <stat.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value ?? 0}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          <Tabs defaultValue="users" className="w-full">
            <div className="border-b px-6 py-2 overflow-x-auto">
              <TabsList className="bg-transparent space-x-4">
                <TabsTrigger value="users" className={tabTriggerClass}>Users</TabsTrigger>
                <TabsTrigger value="businesses" className={tabTriggerClass}>Businesses</TabsTrigger>
                <TabsTrigger value="subscriptions" className={tabTriggerClass}>Subscriptions</TabsTrigger>
                <TabsTrigger value="events" className={tabTriggerClass}>Events</TabsTrigger>
                <TabsTrigger value="news" className={tabTriggerClass}>News</TabsTrigger>
                <TabsTrigger value="jobs" className={tabTriggerClass}>Jobs</TabsTrigger>
                <TabsTrigger value="alerts" className={tabTriggerClass}>Alerts</TabsTrigger>
                <TabsTrigger value="sponsors" className={tabTriggerClass}>Sponsors</TabsTrigger>
                <TabsTrigger value="reports" className={tabTriggerClass}>Reports</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="users" className="p-6">
              <UsersPanel queryClient={queryClient} />
            </TabsContent>

            <TabsContent value="businesses" className="p-6">
              <BusinessesPanel queryClient={queryClient} lastChamberSync={summary?.lastChamberSync} />
            </TabsContent>

            <TabsContent value="subscriptions" className="p-6">
              <SubscriptionsPanel />
            </TabsContent>

            <TabsContent value="events" className="p-6">
              <EventsApprovalPanel queryClient={queryClient} lastVillageSync={summary?.lastVillageSync} />
            </TabsContent>

            <TabsContent value="news" className="p-6">
              <NewsPublisherPanel queryClient={queryClient} />
            </TabsContent>

            <TabsContent value="jobs" className="p-6">
              <JobsPanel queryClient={queryClient} />
            </TabsContent>

            <TabsContent value="alerts" className="p-6">
              <AlertsManagerPanel queryClient={queryClient} />
            </TabsContent>

            <TabsContent value="sponsors" className="p-6">
              <SponsorsPanel queryClient={queryClient} />
            </TabsContent>

            <TabsContent value="reports" className="p-6">
              <ReportsPanel queryClient={queryClient} />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}

type PanelProps = { queryClient: ReturnType<typeof useQueryClient> };
type EventsPanelProps = PanelProps & { lastVillageSync?: VillageSyncStatus };
type BusinessesPanelProps = PanelProps & { lastChamberSync?: ChamberSyncStatus };

function UsersPanel({ queryClient }: PanelProps) {
  const { data: users, isLoading } = useListUsers();
  const updateUser = useAdminUpdateUser();

  const handleRoleChange = (userId: number, role: "resident" | "business_owner" | "admin") => {
    updateUser.mutate({ id: userId, data: { role } }, {
      onSuccess: () => {
        toast.success("User role updated");
        queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() });
      },
      onError: () => toast.error("Failed to update role"),
    });
  };

  return (
    <div className="space-y-4">
      <h3 className="font-bold text-lg mb-4">Manage Users</h3>
      {isLoading ? <Skeleton className="h-64 w-full" /> : (
        <div className="border rounded-md divide-y">
          {users?.map((user) => (
            <div key={user.id} className="p-4 flex items-center justify-between">
              <div>
                <p className="font-medium">{user.name}</p>
                <p className="text-sm text-muted-foreground">{user.email}</p>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-sm font-medium bg-muted px-2 py-1 rounded">{user.points} pts</span>
                <Select defaultValue={user.role} onValueChange={(val: any) => handleRoleChange(user.id, val)}>
                  <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="resident">Resident</SelectItem>
                    <SelectItem value="business_owner">Business Owner</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function EventsApprovalPanel({ queryClient, lastVillageSync }: EventsPanelProps) {
  const { data: pending, isLoading } = useListEvents({ status: "pending" });
  const { data: syncHistory, isLoading: historyLoading } = useGetVillageSyncHistory();
  const updateEvent = useUpdateEvent();
  const syncVillage = useSyncVillageEvents();
  const syncLibrary = useSyncLibraryEvents();
  const syncHps = useSyncHpsEvents();

  const invalidateAfterSync = () => {
    queryClient.invalidateQueries({ queryKey: getListEventsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetAdminSummaryQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetVillageSyncHistoryQueryKey() });
  };

  const moderate = (id: number, status: "approved" | "rejected") => {
    updateEvent.mutate({ id, data: { status } }, {
      onSuccess: () => {
        toast.success(status === "approved" ? "Event approved" : "Event rejected");
        queryClient.invalidateQueries({ queryKey: getListEventsQueryKey({ status: "pending" }) });
        queryClient.invalidateQueries({ queryKey: getListEventsQueryKey() });
      },
      onError: () => toast.error("Failed to update event"),
    });
  };

  const handleSync = () => {
    syncVillage.mutate(undefined, {
      onSuccess: (result) => {
        toast.success(`Synced: ${result.inserted} new event${result.inserted !== 1 ? "s" : ""} added, ${result.skipped} skipped`);
        invalidateAfterSync();
      },
      onError: () => {
        toast.error("Failed to sync village events");
        invalidateAfterSync();
      },
    });
  };

  const handleLibrarySync = () => {
    syncLibrary.mutate(undefined, {
      onSuccess: (result) => {
        toast.success(`Library synced: ${result.inserted} new event${result.inserted !== 1 ? "s" : ""} added, ${result.skipped} skipped`);
        queryClient.invalidateQueries({ queryKey: getListEventsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetAdminSummaryQueryKey() });
      },
      onError: () => toast.error("Failed to sync library events"),
    });
  };

  const handleHpsSync = () => {
    syncHps.mutate(undefined, {
      onSuccess: (result) => {
        toast.success(`HPS synced: ${result.inserted} new event${result.inserted !== 1 ? "s" : ""} added, ${result.skipped} skipped`);
        queryClient.invalidateQueries({ queryKey: getListEventsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetAdminSummaryQueryKey() });
      },
      onError: () => toast.error("Failed to sync HPS events"),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h3 className="font-bold text-lg">Pending Event Submissions</h3>
        <div className="flex items-center gap-3 flex-wrap">
          {lastVillageSync ? (
            <div className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border ${lastVillageSync.success ? "bg-green-50 border-green-200 text-green-700" : "bg-red-50 border-red-200 text-red-700"}`}>
              {lastVillageSync.success
                ? <CheckCircle2 className="h-3.5 w-3.5" />
                : <XCircle className="h-3.5 w-3.5" />}
              <span className="font-medium">{lastVillageSync.success ? "Last sync OK" : "Last sync failed"}</span>
              <span className="text-muted-foreground">·</span>
              <Clock className="h-3 w-3 opacity-60" />
              <span>{new Date(lastVillageSync.syncedAt).toLocaleString()}</span>
              {lastVillageSync.success && (
                <span className="opacity-70">· {lastVillageSync.inserted} added, {lastVillageSync.skipped} skipped</span>
              )}
              {!lastVillageSync.success && lastVillageSync.error && (
                <span className="opacity-70" title={lastVillageSync.error}>· {lastVillageSync.error.slice(0, 60)}{lastVillageSync.error.length > 60 ? "…" : ""}</span>
              )}
            </div>
          ) : (
            <span className="text-xs text-muted-foreground">No sync recorded yet</span>
          )}
          <Button variant="outline" size="sm" onClick={handleSync} disabled={syncVillage.isPending}>
            <RefreshCw className={`h-4 w-4 mr-2 ${syncVillage.isPending ? "animate-spin" : ""}`} />
            {syncVillage.isPending ? "Syncing…" : "Sync Village Events"}
          </Button>
          <Button variant="outline" size="sm" onClick={handleLibrarySync} disabled={syncLibrary.isPending}>
            <RefreshCw className={`h-4 w-4 mr-2 ${syncLibrary.isPending ? "animate-spin" : ""}`} />
            {syncLibrary.isPending ? "Syncing…" : "Sync Library Events"}
          </Button>
          <Button variant="outline" size="sm" onClick={handleHpsSync} disabled={syncHps.isPending}>
            <RefreshCw className={`h-4 w-4 mr-2 ${syncHps.isPending ? "animate-spin" : ""}`} />
            {syncHps.isPending ? "Syncing…" : "Sync HPS Events"}
          </Button>
        </div>
      </div>

      <div className="space-y-2">
        <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Village Sync History (last 30)</h4>
        {historyLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : !syncHistory?.length ? (
          <p className="text-sm text-muted-foreground">No sync attempts recorded yet.</p>
        ) : (
          <div className="border rounded-md overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b">
                <tr>
                  <th className="text-left px-3 py-2 font-medium text-muted-foreground">Time</th>
                  <th className="text-left px-3 py-2 font-medium text-muted-foreground">Status</th>
                  <th className="text-right px-3 py-2 font-medium text-muted-foreground">Added</th>
                  <th className="text-right px-3 py-2 font-medium text-muted-foreground">Skipped</th>
                  <th className="text-left px-3 py-2 font-medium text-muted-foreground">Error</th>
                </tr>
              </thead>
              <tbody className="divide-y max-h-64 overflow-y-auto">
                {syncHistory.map((entry) => (
                  <tr key={entry.id} className={entry.success ? "" : "bg-red-50/50"}>
                    <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">
                      {new Date(entry.syncedAt).toLocaleString()}
                    </td>
                    <td className="px-3 py-2">
                      {entry.success
                        ? <span className="inline-flex items-center gap-1 text-green-700"><CheckCircle2 className="h-3.5 w-3.5" />OK</span>
                        : <span className="inline-flex items-center gap-1 text-red-700"><XCircle className="h-3.5 w-3.5" />Failed</span>}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{entry.inserted ?? 0}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{entry.skipped ?? 0}</td>
                    <td className="px-3 py-2 text-red-600 truncate max-w-xs" title={entry.error ?? undefined}>
                      {entry.error ? entry.error.slice(0, 80) + (entry.error.length > 80 ? "…" : "") : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isLoading ? <Skeleton className="h-64 w-full" /> : !pending?.length ? (
        <div className="text-center py-12 text-muted-foreground">
          <Calendar className="h-12 w-12 mx-auto mb-4 opacity-20" />
          <p>No events are waiting for review.</p>
        </div>
      ) : (
        <div className="border rounded-md divide-y">
          {pending.map((evt) => {
            const officialSource = getOfficialSource(evt.sourceId);
            return (
              <div key={evt.id} className="p-4 flex items-start justify-between gap-4">
                <div className="flex gap-4 min-w-0">
                  {evt.imageUrl && (
                    <img src={mediaUrl(evt.imageUrl)} alt="" className="h-16 w-16 rounded object-cover flex-shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium truncate">{evt.title}</p>
                      <Badge variant="secondary">{evt.category}</Badge>
                      {officialSource && (
                        <Badge className="flex items-center gap-1 bg-blue-600 text-white text-xs">
                          <ShieldCheck className="h-3 w-3" />
                          {officialSource.label}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {evt.organization ? `${evt.organization} · ` : ""}{evt.location}
                    </p>
                    <p className="text-sm text-muted-foreground">{new Date(evt.startDate).toLocaleString()}</p>
                    <p className="text-sm mt-1 line-clamp-2">{evt.description}</p>
                  </div>
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  {officialSource ? (
                    <Badge variant="outline" className="text-xs text-muted-foreground whitespace-nowrap" title="This event is managed by the official RSS sync and cannot be edited here.">
                      Managed by sync
                    </Badge>
                  ) : (
                    <>
                      <Button size="sm" onClick={() => moderate(evt.id, "approved")} disabled={updateEvent.isPending}>
                        <Check className="h-4 w-4 mr-1" /> Approve
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => moderate(evt.id, "rejected")} disabled={updateEvent.isPending}>
                        <X className="h-4 w-4 mr-1" /> Reject
                      </Button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function NewsPublisherPanel({ queryClient }: PanelProps) {
  const { data: news, isLoading } = useListNews();
  const { data: pending, isLoading: pendingLoading } = useListNews({ status: "pending" });
  const createNews = useCreateNews();
  const updateNews = useUpdateNews();
  const [form, setForm] = useState({ title: "", summary: "", body: "", category: "", author: "" });

  const canSubmit = form.title && form.summary && form.body && form.category && form.author;

  const invalidateNews = () => {
    queryClient.invalidateQueries({ queryKey: getListNewsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getListNewsQueryKey({ status: "pending" }) });
  };

  const handlePublish = () => {
    if (!canSubmit) {
      toast.error("Please fill in all fields.");
      return;
    }
    createNews.mutate({ data: form }, {
      onSuccess: () => {
        toast.success("Article published");
        setForm({ title: "", summary: "", body: "", category: "", author: "" });
        invalidateNews();
      },
      onError: () => toast.error("Failed to publish article"),
    });
  };

  const moderateNews = (id: number, status: "approved" | "rejected") => {
    updateNews.mutate({ id, data: { status } }, {
      onSuccess: () => {
        toast.success(status === "approved" ? "Article approved" : "Article rejected");
        invalidateNews();
      },
      onError: () => toast.error("Failed to update article"),
    });
  };

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <h3 className="font-bold text-lg">Resident Submissions (Pending Approval)</h3>
        {pendingLoading ? <Skeleton className="h-32 w-full" /> : !pending?.length ? (
          <p className="text-sm text-muted-foreground">No submissions waiting for review.</p>
        ) : (
          <div className="border rounded-md divide-y">
            {pending.map((post) => (
              <div key={post.id} className="p-4 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium truncate">{post.title}</p>
                    <Badge variant="secondary">{post.category}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{post.author}</p>
                  <p className="text-sm mt-1 line-clamp-2">{post.summary}</p>
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <Button size="sm" onClick={() => moderateNews(post.id, "approved")} disabled={updateNews.isPending}>
                    <Check className="h-4 w-4 mr-1" /> Approve
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => moderateNews(post.id, "rejected")} disabled={updateNews.isPending}>
                    <X className="h-4 w-4 mr-1" /> Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-4">
        <h3 className="font-bold text-lg">Publish an Article</h3>
        <div className="space-y-2">
          <Label htmlFor="news-title">Title</Label>
          <Input id="news-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="news-category">Category</Label>
            <Input id="news-category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="e.g. Community" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="news-author">Author</Label>
            <Input id="news-author" value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="news-summary">Summary</Label>
          <Textarea id="news-summary" rows={2} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="news-body">Body</Label>
          <Textarea id="news-body" rows={6} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
        </div>
        <Button onClick={handlePublish} disabled={!canSubmit || createNews.isPending}>
          {createNews.isPending ? "Publishing..." : "Publish Article"}
        </Button>
      </div>

      <div className="space-y-4">
        <h3 className="font-bold text-lg">Published Articles</h3>
        {isLoading ? <Skeleton className="h-64 w-full" /> : !news?.length ? (
          <p className="text-sm text-muted-foreground">No articles yet.</p>
        ) : (
          <div className="border rounded-md divide-y max-h-[480px] overflow-y-auto">
            {news.map((post) => (
              <div key={post.id} className="p-4">
                <div className="flex items-center gap-2">
                  <p className="font-medium">{post.title}</p>
                  <Badge variant="secondary">{post.category}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {post.author} · {new Date(post.publishedAt).toLocaleDateString()}
                </p>
                <p className="text-sm mt-1 line-clamp-2">{post.summary}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
    </div>
  );
}

function AlertsManagerPanel({ queryClient }: PanelProps) {
  const { data: alerts, isLoading } = useListAlerts();
  const createAlert = useCreateAlert();
  const updateAlert = useUpdateAlert();
  const [form, setForm] = useState<{ title: string; message: string; severity: Severity; area: string }>({
    title: "",
    message: "",
    severity: "info",
    area: "",
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getListAlertsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getListAlertsQueryKey({ active: true }) });
  };

  const handleCreate = () => {
    if (!form.title || !form.message) {
      toast.error("Title and message are required.");
      return;
    }
    createAlert.mutate(
      { data: { title: form.title, message: form.message, severity: form.severity, area: form.area || undefined } },
      {
        onSuccess: () => {
          toast.success("Alert published");
          setForm({ title: "", message: "", severity: "info", area: "" });
          invalidate();
        },
        onError: () => toast.error("Failed to publish alert"),
      },
    );
  };

  const toggleActive = (id: number, active: boolean) => {
    updateAlert.mutate({ id, data: { active } }, {
      onSuccess: () => {
        toast.success(active ? "Alert activated" : "Alert deactivated");
        invalidate();
      },
      onError: () => toast.error("Failed to update alert"),
    });
  };

  const severityVariant = (s: Severity) => (s === "emergency" ? "destructive" : s === "warning" ? "default" : "secondary");

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-4">
        <h3 className="font-bold text-lg">Create an Alert</h3>
        <div className="space-y-2">
          <Label htmlFor="alert-title">Title</Label>
          <Input id="alert-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="alert-message">Message</Label>
          <Textarea id="alert-message" rows={3} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Severity</Label>
            <Select value={form.severity} onValueChange={(val: Severity) => setForm({ ...form, severity: val })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="info">Info</SelectItem>
                <SelectItem value="warning">Warning</SelectItem>
                <SelectItem value="emergency">Emergency</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="alert-area">Area (optional)</Label>
            <Input id="alert-area" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} placeholder="e.g. Downtown" />
          </div>
        </div>
        <Button onClick={handleCreate} disabled={createAlert.isPending}>
          {createAlert.isPending ? "Publishing..." : "Publish Alert"}
        </Button>
      </div>

      <div className="space-y-4">
        <h3 className="font-bold text-lg">Manage Alerts</h3>
        {isLoading ? <Skeleton className="h-64 w-full" /> : !alerts?.length ? (
          <p className="text-sm text-muted-foreground">No alerts yet.</p>
        ) : (
          <div className="border rounded-md divide-y max-h-[480px] overflow-y-auto">
            {alerts.map((alert) => (
              <div key={alert.id} className="p-4 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium truncate">{alert.title}</p>
                    <Badge variant={severityVariant(alert.severity)}>{alert.severity}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2">{alert.message}</p>
                  {alert.area && <p className="text-xs text-muted-foreground mt-1">Area: {alert.area}</p>}
                </div>
                <div className="flex flex-col items-center gap-1 flex-shrink-0">
                  <Switch checked={alert.active} onCheckedChange={(checked) => toggleActive(alert.id, checked)} />
                  <span className="text-xs text-muted-foreground">{alert.active ? "Active" : "Off"}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function BusinessesPanel({ queryClient, lastChamberSync }: BusinessesPanelProps) {
  const { data: businesses, isLoading } = useListBusinesses();
  const updateBusiness = useUpdateBusiness();
  const syncChamber = useSyncChamber();

  const patch = (id: number, data: { featured?: boolean; verified?: boolean }, label: string) => {
    updateBusiness.mutate({ id, data }, {
      onSuccess: () => {
        toast.success(label);
        queryClient.invalidateQueries({ queryKey: getListBusinessesQueryKey() });
      },
      onError: () => toast.error("Failed to update business"),
    });
  };

  const handleChamberSync = () => {
    syncChamber.mutate(undefined, {
      onSuccess: (result) => {
        toast.success(`Chamber sync complete: ${result.inserted} added, ${result.updated} updated, ${result.skipped} skipped`);
        queryClient.invalidateQueries({ queryKey: getListBusinessesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetAdminSummaryQueryKey() });
      },
      onError: () => toast.error("Chamber sync failed"),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-lg">Manage Businesses</h3>
        <div className="flex items-center gap-3">
          {lastChamberSync && (
            <div className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border ${lastChamberSync.success ? "bg-green-50 border-green-200 text-green-700" : "bg-red-50 border-red-200 text-red-700"}`}>
              {lastChamberSync.success ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
              <span className="font-medium">{lastChamberSync.success ? "Chamber sync OK" : "Chamber sync failed"}</span>
              <span className="opacity-70">· {new Date(lastChamberSync.syncedAt).toLocaleString()}</span>
              {lastChamberSync.success && (
                <span className="opacity-70">· {lastChamberSync.inserted} added, {lastChamberSync.updated} updated, {lastChamberSync.skipped} skipped</span>
              )}
              {!lastChamberSync.success && lastChamberSync.error && (
                <span className="opacity-70" title={lastChamberSync.error}>· {lastChamberSync.error.slice(0, 60)}{lastChamberSync.error.length > 60 ? "…" : ""}</span>
              )}
            </div>
          )}
          <Button size="sm" variant="outline" onClick={handleChamberSync} disabled={syncChamber.isPending}>
            <RefreshCw className={`h-4 w-4 mr-2 ${syncChamber.isPending ? "animate-spin" : ""}`} />
            {syncChamber.isPending ? "Syncing…" : "Sync Chamber"}
          </Button>
        </div>
      </div>
      {isLoading ? <Skeleton className="h-64 w-full" /> : !businesses?.length ? (
        <p className="text-sm text-muted-foreground">No businesses yet.</p>
      ) : (
        <div className="border rounded-md divide-y">
          {businesses.map((biz) => (
            <div key={biz.id} className="p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-medium truncate">{biz.name}</p>
                  <Badge variant="secondary" className="capitalize">{biz.plan}</Badge>
                  {biz.verified && <Badge><ShieldCheck className="h-3 w-3 mr-1" /> Verified</Badge>}
                  {biz.featured && <Badge variant="default"><Star className="h-3 w-3 mr-1" /> Featured</Badge>}
                  {biz.chamberSourceId && <Badge className="bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-100">Chamber</Badge>}
                </div>
                <p className="text-sm text-muted-foreground truncate">{biz.category} · {biz.address}</p>
              </div>
              <div className="flex items-center gap-4 flex-shrink-0">
                <div className="flex flex-col items-center gap-1">
                  <Switch checked={biz.verified} onCheckedChange={(c) => patch(biz.id, { verified: c }, c ? "Business verified" : "Verification removed")} />
                  <span className="text-xs text-muted-foreground">Verified</span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <Switch checked={biz.featured} onCheckedChange={(c) => patch(biz.id, { featured: c }, c ? "Business featured" : "Feature removed")} />
                  <span className="text-xs text-muted-foreground">Featured</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SubscriptionsPanel() {
  const { data: businesses, isLoading } = useListBusinesses();
  const paid = businesses?.filter((b) => b.plan && b.plan !== "free") ?? [];

  return (
    <div className="space-y-4">
      <h3 className="font-bold text-lg flex items-center gap-2"><CreditCard className="h-5 w-5" /> Active Subscriptions</h3>
      {isLoading ? <Skeleton className="h-64 w-full" /> : !paid.length ? (
        <p className="text-sm text-muted-foreground">No businesses on a paid plan yet.</p>
      ) : (
        <div className="border rounded-md divide-y">
          {paid.map((biz) => (
            <div key={biz.id} className="p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-medium truncate">{biz.name}</p>
                <p className="text-sm text-muted-foreground truncate">{biz.category}</p>
              </div>
              <Badge variant="default" className="capitalize flex-shrink-0">{biz.plan}</Badge>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function JobsPanel({ queryClient }: PanelProps) {
  const { data: jobs, isLoading } = useListJobs();
  const createJob = useCreateJob();
  const [form, setForm] = useState<{ title: string; type: "job" | "internship" | "apprenticeship" | "scholarship" | "volunteer"; organization: string; location: string; description: string }>({
    title: "", type: "job", organization: "", location: "", description: "",
  });

  const canSubmit = form.title && form.organization && form.location && form.description;

  const handleCreate = () => {
    if (!canSubmit) {
      toast.error("Please fill in all fields.");
      return;
    }
    createJob.mutate({ data: form }, {
      onSuccess: () => {
        toast.success("Listing posted");
        setForm({ title: "", type: "job", organization: "", location: "", description: "" });
        queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
      },
      onError: () => toast.error("Failed to post listing"),
    });
  };

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-4">
        <h3 className="font-bold text-lg flex items-center gap-2"><Briefcase className="h-5 w-5" /> Post a Listing</h3>
        <div className="space-y-2">
          <Label htmlFor="job-title">Title</Label>
          <Input id="job-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Type</Label>
            <Select value={form.type} onValueChange={(val: any) => setForm({ ...form, type: val })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="job">Job</SelectItem>
                <SelectItem value="internship">Internship</SelectItem>
                <SelectItem value="apprenticeship">Apprenticeship</SelectItem>
                <SelectItem value="scholarship">Scholarship</SelectItem>
                <SelectItem value="volunteer">Volunteer</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="job-org">Organization</Label>
            <Input id="job-org" value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })} />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="job-loc">Location</Label>
          <Input id="job-loc" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="job-desc">Description</Label>
          <Textarea id="job-desc" rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <Button onClick={handleCreate} disabled={!canSubmit || createJob.isPending}>
          {createJob.isPending ? "Posting..." : "Post Listing"}
        </Button>
      </div>

      <div className="space-y-4">
        <h3 className="font-bold text-lg">Current Listings</h3>
        {isLoading ? <Skeleton className="h-64 w-full" /> : !jobs?.length ? (
          <p className="text-sm text-muted-foreground">No listings yet.</p>
        ) : (
          <div className="border rounded-md divide-y max-h-[480px] overflow-y-auto">
            {jobs.map((job) => (
              <div key={job.id} className="p-4">
                <div className="flex items-center gap-2">
                  <p className="font-medium">{job.title}</p>
                  <Badge variant="secondary" className="capitalize">{job.type}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">{job.organization} · {job.location}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SponsorsPanel({ queryClient }: PanelProps) {
  const { data: sponsors, isLoading } = useListSponsors();
  const createSponsor = useCreateSponsor();
  const updateSponsor = useUpdateSponsor();
  const deleteSponsor = useDeleteSponsor();
  const [form, setForm] = useState({ name: "", website: "", tier: "community" });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getListSponsorsQueryKey() });

  const handleCreate = () => {
    if (!form.name.trim()) {
      toast.error("Name is required.");
      return;
    }
    createSponsor.mutate(
      { data: { name: form.name.trim(), website: form.website.trim() || undefined, tier: form.tier } },
      {
        onSuccess: () => {
          toast.success("Sponsor added");
          setForm({ name: "", website: "", tier: "community" });
          invalidate();
        },
        onError: () => toast.error("Failed to add sponsor"),
      },
    );
  };

  const toggle = (id: number, active: boolean) => {
    updateSponsor.mutate({ id, data: { active } }, {
      onSuccess: () => { toast.success(active ? "Sponsor activated" : "Sponsor deactivated"); invalidate(); },
      onError: () => toast.error("Failed to update sponsor"),
    });
  };

  const remove = (id: number) => {
    deleteSponsor.mutate({ id }, {
      onSuccess: () => { toast.success("Sponsor removed"); invalidate(); },
      onError: () => toast.error("Failed to remove sponsor"),
    });
  };

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-4">
        <h3 className="font-bold text-lg flex items-center gap-2"><Megaphone className="h-5 w-5" /> Add a Sponsor</h3>
        <div className="space-y-2">
          <Label htmlFor="sponsor-name">Name</Label>
          <Input id="sponsor-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="sponsor-web">Website (optional)</Label>
          <Input id="sponsor-web" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://..." />
        </div>
        <div className="space-y-2">
          <Label>Tier</Label>
          <Select value={form.tier} onValueChange={(val) => setForm({ ...form, tier: val })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="platinum">Platinum</SelectItem>
              <SelectItem value="gold">Gold</SelectItem>
              <SelectItem value="silver">Silver</SelectItem>
              <SelectItem value="community">Community</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button onClick={handleCreate} disabled={createSponsor.isPending}>
          {createSponsor.isPending ? "Adding..." : "Add Sponsor"}
        </Button>
      </div>

      <div className="space-y-4">
        <h3 className="font-bold text-lg">Sponsors</h3>
        {isLoading ? <Skeleton className="h-64 w-full" /> : !sponsors?.length ? (
          <p className="text-sm text-muted-foreground">No sponsors yet.</p>
        ) : (
          <div className="border rounded-md divide-y max-h-[480px] overflow-y-auto">
            {sponsors.map((sponsor) => (
              <div key={sponsor.id} className="p-4 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium truncate">{sponsor.name}</p>
                    <Badge variant="secondary" className="capitalize">{sponsor.tier}</Badge>
                  </div>
                  {sponsor.website && <p className="text-sm text-muted-foreground truncate">{sponsor.website}</p>}
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <Switch checked={sponsor.active} onCheckedChange={(c) => toggle(sponsor.id, c)} />
                  <Button size="icon" variant="ghost" onClick={() => remove(sponsor.id)} disabled={deleteSponsor.isPending}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ReportsPanel({ queryClient }: PanelProps) {
  const { data: reports, isLoading } = useListReports();
  const updateReport = useUpdateReport();

  const resolve = (id: number, status: "resolved" | "dismissed") => {
    updateReport.mutate({ id, data: { status } }, {
      onSuccess: () => {
        toast.success(status === "resolved" ? "Report resolved" : "Report dismissed");
        queryClient.invalidateQueries({ queryKey: getListReportsQueryKey() });
      },
      onError: () => toast.error("Failed to update report"),
    });
  };

  const statusVariant = (s: string) => (s === "open" ? "destructive" : s === "resolved" ? "default" : "secondary");

  return (
    <div className="space-y-4">
      <h3 className="font-bold text-lg flex items-center gap-2"><Flag className="h-5 w-5" /> Reported Content</h3>
      {isLoading ? <Skeleton className="h-64 w-full" /> : !reports?.length ? (
        <div className="text-center py-12 text-muted-foreground">
          <Flag className="h-12 w-12 mx-auto mb-4 opacity-20" />
          <p>No reports to review.</p>
        </div>
      ) : (
        <div className="border rounded-md divide-y">
          {reports.map((report) => (
            <div key={report.id} className="p-4 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="capitalize">{report.targetType} #{report.targetId}</Badge>
                  <Badge variant={statusVariant(report.status)} className="capitalize">{report.status}</Badge>
                </div>
                <p className="font-medium mt-1">{report.reason}</p>
                {report.details && <p className="text-sm text-muted-foreground line-clamp-2">{report.details}</p>}
                {report.reporterName && <p className="text-xs text-muted-foreground mt-1">Reported by {report.reporterName}</p>}
              </div>
              {report.status === "open" && (
                <div className="flex gap-2 flex-shrink-0">
                  <Button size="sm" onClick={() => resolve(report.id, "resolved")} disabled={updateReport.isPending}>
                    <Check className="h-4 w-4 mr-1" /> Resolve
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => resolve(report.id, "dismissed")} disabled={updateReport.isPending}>
                    <X className="h-4 w-4 mr-1" /> Dismiss
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
