import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useClaimBusiness } from "@workspace/api-client-react";
import { useParams, useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const claimSchema = z.object({
  ownerName: z.string().min(1, "Name is required"),
  ownerEmail: z.string().email("Invalid email address"),
  phone: z.string().optional(),
  message: z.string().optional(),
});

export default function ClaimBusiness() {
  const params = useParams();
  const id = Number(params.id);
  const [, setLocation] = useLocation();
  const claimMutation = useClaimBusiness();

  const form = useForm<z.infer<typeof claimSchema>>({
    resolver: zodResolver(claimSchema),
    defaultValues: {
      ownerName: "",
      ownerEmail: "",
      phone: "",
      message: "",
    },
  });

  function onSubmit(data: z.infer<typeof claimSchema>) {
    claimMutation.mutate({ id, data }, {
      onSuccess: () => {
        toast.success("Claim submitted successfully. We will contact you soon.");
        setLocation(`/businesses/${id}`);
      },
      onError: () => {
        toast.error("Failed to submit claim.");
      }
    });
  }

  return (
    <div className="container max-w-2xl mx-auto px-4 py-16">
      <Card>
        <CardHeader>
          <CardTitle>Claim Business</CardTitle>
          <CardDescription>
            Verify you are the owner or authorized representative to manage this listing.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="ownerName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Full Name</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Jane Doe" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="ownerEmail"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Business Email</FormLabel>
                    <FormControl>
                      <Input type="email" {...field} placeholder="jane@example.com" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone Number</FormLabel>
                    <FormControl>
                      <Input type="tel" {...field} placeholder="(555) 123-4567" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="message"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Additional Information</FormLabel>
                    <FormControl>
                      <Textarea {...field} placeholder="Any additional proof of ownership..." />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" className="w-full" disabled={claimMutation.isPending}>
                {claimMutation.isPending ? "Submitting..." : "Submit Claim"}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
