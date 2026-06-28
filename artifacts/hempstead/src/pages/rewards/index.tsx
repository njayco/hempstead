import { useGetRewardsDashboard } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Trophy, Gift, ArrowRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";

export default function Rewards() {
  const { data: dashboard, isLoading } = useGetRewardsDashboard();

  if (isLoading) return <div className="container mx-auto p-8"><Skeleton className="h-[400px] w-full" /></div>;

  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Community Rewards</h1>
        <p className="text-muted-foreground">Earn points for participating, redeem them for local perks.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <Card className="bg-primary text-primary-foreground">
          <CardHeader>
            <CardTitle className="text-primary-foreground">Your Balance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2 mb-6">
              <span className="text-6xl font-black">{dashboard?.points || 0}</span>
              <span className="text-xl">pts</span>
            </div>
            <p className="text-primary-foreground/80">Attend events and support local businesses to earn more points!</p>
          </CardContent>
        </Card>

        <div className="md:col-span-2 space-y-6">
          <h2 className="text-2xl font-bold">Redeem Rewards</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {dashboard?.rewards?.map((reward) => (
              <Card key={reward.id}>
                <CardContent className="p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div className="p-2 bg-secondary/10 rounded-lg text-secondary">
                      <Gift className="h-6 w-6" />
                    </div>
                    <span className="font-bold text-lg">{reward.pointsCost} pts</span>
                  </div>
                  <h3 className="font-bold text-lg mb-1">{reward.title}</h3>
                  <p className="text-sm text-muted-foreground mb-4">{reward.description}</p>
                  <Button className="w-full" disabled={(dashboard?.points || 0) < reward.pointsCost}>
                    Redeem
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
