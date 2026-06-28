import { useGetJob, getGetJobQueryKey } from "@workspace/api-client-react";
import { useParams } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Briefcase, MapPin, DollarSign, ExternalLink } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function JobDetail() {
  const params = useParams();
  const id = Number(params.id);
  const { data: job, isLoading } = useGetJob(id, { query: { enabled: !!id, queryKey: getGetJobQueryKey(id) } });

  if (isLoading) return <div className="container max-w-4xl mx-auto px-4 py-8"><Skeleton className="h-[300px] w-full" /></div>;
  if (!job) return <div className="container mx-auto px-4 py-8 text-center">Job not found.</div>;

  return (
    <div className="container max-w-4xl mx-auto px-4 py-12">
      <div className="flex flex-col md:flex-row gap-8">
        <div className="flex-1 space-y-8">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-2">{job.title}</h1>
            <p className="text-xl text-muted-foreground">{job.organization}</p>
          </div>
          
          <div className="prose dark:prose-invert max-w-none whitespace-pre-wrap">
            {job.description}
          </div>
        </div>

        <div className="w-full md:w-80 space-y-6">
          <Card>
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <MapPin className="h-5 w-5 text-muted-foreground" />
                <span>{job.location}</span>
              </div>
              <div className="flex items-center gap-3">
                <Briefcase className="h-5 w-5 text-muted-foreground" />
                <span className="capitalize">{job.type}</span>
              </div>
              {job.compensation && (
                <div className="flex items-center gap-3">
                  <DollarSign className="h-5 w-5 text-muted-foreground" />
                  <span>{job.compensation}</span>
                </div>
              )}
              {job.applyUrl && (
                <div className="pt-4 border-t">
                  <a href={job.applyUrl} target="_blank" rel="noopener noreferrer">
                    <Button className="w-full" size="lg">Apply Now <ExternalLink className="ml-2 h-4 w-4" /></Button>
                  </a>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
