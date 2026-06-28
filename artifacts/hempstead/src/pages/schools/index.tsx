import { useListSchools } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GraduationCap, MapPin } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function Schools() {
  const { data: schools, isLoading } = useListSchools();

  const districtSchools = schools?.filter((s) => s.type !== "private") ?? [];
  const privateSchools = schools?.filter((s) => s.type === "private") ?? [];

  const SchoolCard = ({ school }: { school: NonNullable<typeof schools>[number] }) => (
    <Link key={school.id} href={`/schools/${school.id}`}>
      <Card className="hover:border-primary/50 transition-colors cursor-pointer h-full">
        <CardHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-primary/10 rounded-lg">
              <GraduationCap className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <CardTitle className="text-lg">{school.name}</CardTitle>
                {school.type === "private" && (
                  <Badge variant="secondary" className="text-xs shrink-0">
                    {school.name.toLowerCase().includes("university") ? "University" : "Private"}
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground capitalize">{school.type} • {school.gradeRange}</p>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-sm text-muted-foreground flex items-center">
            <MapPin className="h-4 w-4 mr-2 shrink-0" />
            <span className="truncate">{school.address}</span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );

  return (
    <div className="container mx-auto px-4 py-8 space-y-10">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Schools Hub</h1>
        <p className="text-muted-foreground">Educational institutions in Hempstead.</p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {Array(8).fill(0).map((_, i) => <Skeleton key={i} className="h-48 w-full" />)}
        </div>
      ) : (
        <>
          <section>
            <div className="mb-4">
              <h2 className="text-xl font-semibold">Hempstead Union Free School District</h2>
              <p className="text-sm text-muted-foreground">Public schools operated by the district</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {districtSchools.map((school) => (
                <SchoolCard key={school.id} school={school} />
              ))}
            </div>
          </section>

          {privateSchools.length > 0 && (
            <section>
              <div className="mb-4">
                <h2 className="text-xl font-semibold">Private & University</h2>
                <p className="text-sm text-muted-foreground">Not part of the Hempstead Union Free School District</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {privateSchools.map((school) => (
                  <SchoolCard key={school.id} school={school} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
