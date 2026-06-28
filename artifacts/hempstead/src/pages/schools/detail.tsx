import { mediaUrl } from "@/lib/utils";
import { useGetSchool, getGetSchoolQueryKey } from "@workspace/api-client-react";
import { useParams } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { GraduationCap, MapPin, Globe, Phone } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function SchoolDetail() {
  const params = useParams();
  const id = Number(params.id);
  const { data: school, isLoading } = useGetSchool(id, { query: { enabled: !!id, queryKey: getGetSchoolQueryKey(id) } });

  if (isLoading) return <div className="container max-w-4xl mx-auto px-4 py-8"><Skeleton className="h-[300px] w-full" /></div>;
  if (!school) return <div className="container mx-auto px-4 py-8 text-center">School not found.</div>;

  return (
    <div className="container max-w-4xl mx-auto px-4 py-12">
      {school.imageUrl && (
        <div className="w-full h-64 md:h-80 rounded-xl overflow-hidden mb-8">
          <img src={mediaUrl(school.imageUrl)} alt={school.name} className="w-full h-full object-cover" />
        </div>
      )}
      <div className="flex flex-col md:flex-row gap-8">
        <div className="flex-1 space-y-8">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <span className="text-primary font-medium text-sm bg-primary/10 px-3 py-1 rounded-full capitalize">{school.type}</span>
              {school.gradeRange && <span className="text-muted-foreground text-sm border px-3 py-1 rounded-full">{school.gradeRange}</span>}
              {school.mascot && <span className="text-secondary font-medium text-sm bg-secondary/10 px-3 py-1 rounded-full">{school.mascot}</span>}
            </div>
            <h1 className="text-3xl md:text-5xl font-bold tracking-tight">{school.name}</h1>
          </div>
          
          <div className="prose dark:prose-invert max-w-none whitespace-pre-wrap text-lg leading-relaxed">
            {school.description}
          </div>
        </div>

        <div className="w-full md:w-80 space-y-6">
          <Card>
            <CardContent className="p-6 space-y-4">
              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 text-muted-foreground mt-0.5" />
                <span>{school.address}</span>
              </div>
              {school.phone && (
                <div className="flex items-center gap-3">
                  <Phone className="h-5 w-5 text-muted-foreground" />
                  <a href={`tel:${school.phone}`} className="hover:text-primary hover:underline">{school.phone}</a>
                </div>
              )}
              {school.website && (
                <div className="flex items-center gap-3">
                  <Globe className="h-5 w-5 text-muted-foreground" />
                  <a href={school.website} target="_blank" rel="noopener noreferrer" className="hover:text-primary hover:underline">Visit Website</a>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
