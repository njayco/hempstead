import { mediaUrl } from "@/lib/utils";
import { useListGroups } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Users } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function Groups() {
  const { data: groups, isLoading } = useListGroups();

  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Community Groups</h1>
        <p className="text-muted-foreground">Connect with people who share your interests.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {isLoading ? (
          Array(6).fill(0).map((_, i) => <Skeleton key={i} className="h-64 w-full" />)
        ) : groups?.map((group) => (
          <Link key={group.id} href={`/groups/${group.id}`}>
            <Card className="hover:border-primary/50 transition-colors cursor-pointer overflow-hidden h-full flex flex-col">
              <div className="h-32 bg-muted relative">
                {group.imageUrl ? (
                  <img src={mediaUrl(group.imageUrl)} alt={group.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Users className="h-8 w-8 text-muted-foreground opacity-20" />
                  </div>
                )}
                <div className="absolute top-2 right-2 bg-background/80 backdrop-blur text-xs font-medium px-2 py-1 rounded">
                  {group.category}
                </div>
              </div>
              <CardContent className="p-6 flex-1 flex flex-col">
                <h3 className="font-bold text-xl mb-2">{group.name}</h3>
                <p className="text-muted-foreground text-sm line-clamp-2 mb-4 flex-1">{group.description}</p>
                <div className="flex items-center text-sm font-medium text-primary">
                  <Users className="h-4 w-4 mr-1.5" />
                  {group.memberCount} members
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
