import { useListPlans } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

export default function Plans() {
  const { data: plans, isLoading } = useListPlans();

  const handleCheckout = (planName: string, price: number) => {
    // Payment processing is not yet wired up. Stripe checkout will be added
    // here so business owners can pay for and activate a paid tier.
    if (price === 0) {
      toast.success(`You're on the ${planName} plan — no payment needed.`);
      return;
    }
    toast.info(
      `Secure checkout for the ${planName} plan ($${price}/mo) is coming soon.`,
    );
  };

  if (isLoading) return <div className="container mx-auto p-8"><Skeleton className="h-[400px] w-full" /></div>;

  return (
    <div className="container mx-auto px-4 py-16 space-y-12">
      <div className="text-center max-w-3xl mx-auto">
        <h1 className="text-4xl font-bold tracking-tight mb-4">Grow Your Business Locally</h1>
        <p className="text-xl text-muted-foreground">Choose the plan that fits your goals and reach more customers in Hempstead.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
        {plans?.map((plan) => (
          <Card key={plan.id} className={`flex flex-col ${plan.highlighted ? 'border-primary shadow-lg scale-105 z-10 relative' : ''}`}>
            {plan.highlighted && (
              <div className="bg-primary text-primary-foreground text-center py-1 text-sm font-bold uppercase tracking-wider">
                Most Popular
              </div>
            )}
            <CardHeader>
              <CardTitle className="text-2xl">{plan.name}</CardTitle>
              <CardDescription>{plan.tagline}</CardDescription>
              <div className="mt-4">
                <span className="text-4xl font-black">${plan.price}</span>
                <span className="text-muted-foreground">/mo</span>
              </div>
            </CardHeader>
            <CardContent className="flex-1">
              <ul className="space-y-3">
                {plan.features.map((feature, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <Check className="h-4 w-4 text-secondary mt-0.5 flex-shrink-0" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
            <CardFooter>
              <Button
                className="w-full"
                variant={plan.highlighted ? "default" : "outline"}
                onClick={() => handleCheckout(plan.name, plan.price)}
              >
                {plan.price === 0 ? `Choose ${plan.name}` : `Subscribe to ${plan.name}`}
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}
