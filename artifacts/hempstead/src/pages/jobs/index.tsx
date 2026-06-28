import { useState } from "react";
import { useListJobs, useCreateJob, getListJobsQueryKey } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Briefcase, MapPin, DollarSign, Plus } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

const jobSchema = z.object({
  title: z.string().min(1, "Required"),
  type: z.enum(['job', 'internship', 'apprenticeship', 'scholarship', 'volunteer']),
  organization: z.string().min(1, "Required"),
  location: z.string().min(1, "Required"),
  description: z.string().min(1, "Required"),
  compensation: z.string().optional(),
  applyUrl: z.string().optional(),
});

export default function Jobs() {
  const { data: jobs, isLoading } = useListJobs();
  const createJob = useCreateJob();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const form = useForm<z.infer<typeof jobSchema>>({
    resolver: zodResolver(jobSchema),
    defaultValues: { title: "", type: "job", organization: "", location: "", description: "", compensation: "", applyUrl: "" }
  });

  const onSubmit = (data: z.infer<typeof jobSchema>) => {
    createJob.mutate({ data }, {
      onSuccess: () => {
        toast.success("Job posted successfully!");
        setOpen(false);
        form.reset();
        queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
      },
      onError: () => toast.error("Failed to post job.")
    });
  };

  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Jobs Hub</h1>
          <p className="text-muted-foreground">Local opportunities in Hempstead.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="mr-2 h-4 w-4"/> Post an Opportunity</Button>
          </DialogTrigger>
          <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Post a Job or Opportunity</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField control={form.control} name="title" render={({ field }) => (
                  <FormItem><FormLabel>Job Title</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="organization" render={({ field }) => (
                  <FormItem><FormLabel>Company / Organization</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="type" render={({ field }) => (
                    <FormItem><FormLabel>Type</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl><SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="job">Job</SelectItem>
                          <SelectItem value="internship">Internship</SelectItem>
                          <SelectItem value="apprenticeship">Apprenticeship</SelectItem>
                          <SelectItem value="scholarship">Scholarship</SelectItem>
                          <SelectItem value="volunteer">Volunteer</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="location" render={({ field }) => (
                    <FormItem><FormLabel>Location</FormLabel><FormControl><Input {...field} placeholder="e.g. Remote, Hybrid, On-site" /></FormControl><FormMessage /></FormItem>
                  )} />
                </div>
                <FormField control={form.control} name="compensation" render={({ field }) => (
                  <FormItem><FormLabel>Compensation (Optional)</FormLabel><FormControl><Input {...field} placeholder="e.g. $20/hr, $50k-$70k" /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="applyUrl" render={({ field }) => (
                  <FormItem><FormLabel>Apply URL or Email (Optional)</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="description" render={({ field }) => (
                  <FormItem><FormLabel>Description</FormLabel><FormControl><Textarea {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <Button type="submit" disabled={createJob.isPending} className="w-full">
                  {createJob.isPending ? "Posting..." : "Post Opportunity"}
                </Button>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="space-y-4">
        {isLoading ? (
          Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-32 w-full" />)
        ) : jobs?.map((job) => (
          <Link key={job.id} href={`/jobs/${job.id}`}>
            <Card className="hover:border-primary/50 transition-colors cursor-pointer">
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row justify-between gap-4">
                  <div>
                    <h3 className="font-bold text-xl text-primary mb-1">{job.title}</h3>
                    <p className="font-medium text-foreground mb-3">{job.organization}</p>
                    <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                      <div className="flex items-center"><MapPin className="h-4 w-4 mr-1"/>{job.location}</div>
                      <div className="flex items-center capitalize"><Briefcase className="h-4 w-4 mr-1"/>{job.type}</div>
                      {job.compensation && <div className="flex items-center"><DollarSign className="h-4 w-4 mr-1"/>{job.compensation}</div>}
                    </div>
                  </div>
                  <div className="text-sm text-muted-foreground md:text-right">
                    Posted {format(new Date(job.postedAt), 'MMM d, yyyy')}
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
