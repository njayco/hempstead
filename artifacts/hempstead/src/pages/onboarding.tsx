import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useUpdateMyRole } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Building2, Home } from "lucide-react";
import { toast } from "sonner";

const roleSchema = z.object({
  role: z.enum(["resident", "business_owner"], {
    required_error: "Please select a role to continue.",
  }),
});

export default function Onboarding() {
  const [, setLocation] = useLocation();
  const updateRole = useUpdateMyRole();

  const form = useForm<z.infer<typeof roleSchema>>({
    resolver: zodResolver(roleSchema),
  });

  function onSubmit(data: z.infer<typeof roleSchema>) {
    updateRole.mutate({ data }, {
      onSuccess: () => {
        toast.success("Profile updated!");
        if (data.role === "business_owner") {
          setLocation("/dashboard");
        } else {
          setLocation("/portal");
        }
      },
      onError: () => {
        toast.error("Failed to update profile.");
      }
    });
  }

  return (
    <div className="container max-w-2xl mx-auto px-4 py-16">
      <Card className="border-none shadow-lg">
        <CardHeader className="text-center pb-8">
          <CardTitle className="text-3xl font-display font-bold">Welcome to Hempstead.co</CardTitle>
          <CardDescription className="text-lg">
            How will you be using the platform?
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem className="space-y-4">
                    <FormControl>
                      <RadioGroup
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        className="grid grid-cols-1 md:grid-cols-2 gap-4"
                      >
                        <FormItem>
                          <FormControl>
                            <RadioGroupItem value="resident" className="peer sr-only" />
                          </FormControl>
                          <FormLabel className="flex flex-col items-center justify-center p-6 border-2 rounded-xl cursor-pointer hover:bg-slate-50 peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/5 transition-all text-center">
                            <Home className="h-10 w-10 mb-4 text-primary" />
                            <span className="text-lg font-bold">Resident</span>
                            <span className="text-sm font-normal text-muted-foreground mt-2">
                              I live, work, or study in Hempstead. I want to stay connected.
                            </span>
                          </FormLabel>
                        </FormItem>
                        <FormItem>
                          <FormControl>
                            <RadioGroupItem value="business_owner" className="peer sr-only" />
                          </FormControl>
                          <FormLabel className="flex flex-col items-center justify-center p-6 border-2 rounded-xl cursor-pointer hover:bg-slate-50 peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/5 transition-all text-center">
                            <Building2 className="h-10 w-10 mb-4 text-primary" />
                            <span className="text-lg font-bold">Business Owner</span>
                            <span className="text-sm font-normal text-muted-foreground mt-2">
                              I own or manage a business in Hempstead. I want to claim my listing.
                            </span>
                          </FormLabel>
                        </FormItem>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage className="text-center" />
                  </FormItem>
                )}
              />
              <div className="flex justify-center">
                <Button type="submit" size="lg" className="w-full md:w-auto px-12" disabled={updateRole.isPending}>
                  {updateRole.isPending ? "Saving..." : "Continue"}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
