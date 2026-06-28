import { useListAlerts } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { AlertTriangle, Info, AlertCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";

export default function Alerts() {
  const { data: alerts, isLoading } = useListAlerts();

  const getIcon = (severity: string) => {
    switch (severity) {
      case 'emergency': return <AlertTriangle className="h-6 w-6 text-destructive" />;
      case 'warning': return <AlertCircle className="h-6 w-6 text-orange-500" />;
      default: return <Info className="h-6 w-6 text-blue-500" />;
    }
  };

  const getBg = (severity: string) => {
    switch (severity) {
      case 'emergency': return 'bg-destructive/10 border-destructive/20';
      case 'warning': return 'bg-orange-500/10 border-orange-500/20';
      default: return 'bg-blue-500/10 border-blue-500/20';
    }
  };

  return (
    <div className="container max-w-3xl mx-auto px-4 py-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Village Alerts</h1>
        <p className="text-muted-foreground">Official emergency and informational alerts for Hempstead.</p>
      </div>

      <div className="space-y-4">
        {isLoading ? (
          Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)
        ) : alerts?.length === 0 ? (
          <div className="text-center py-12">
            <Info className="h-12 w-12 mx-auto text-muted-foreground opacity-20 mb-4" />
            <h3 className="text-lg font-semibold">No active alerts</h3>
          </div>
        ) : alerts?.map((alert) => (
          <Card key={alert.id} className={`${getBg(alert.severity)} border`}>
            <CardContent className="p-6 flex items-start gap-4">
              <div className="mt-1">{getIcon(alert.severity)}</div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-bold text-lg">{alert.title}</h3>
                  {!alert.active && <span className="text-xs bg-slate-200 text-slate-700 px-2 py-0.5 rounded">Resolved</span>}
                </div>
                <p className="text-sm mb-2">{alert.message}</p>
                <div className="text-xs text-muted-foreground opacity-80">
                  {format(new Date(alert.createdAt), 'MMM d, yyyy • h:mm a')}
                  {alert.area && ` • Area: ${alert.area}`}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
