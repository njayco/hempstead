import { mediaUrl } from "@/lib/utils";
import { useGetGroup, useJoinGroup, getGetGroupQueryKey } from "@workspace/api-client-react";
import { useParams } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Users } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

export default function GroupDetail() {
  const params = useParams();
  const id = Number(params.id);
  const { data: group, isLoading } = useGetGroup(id, { query: { enabled: !!id, queryKey: getGetGroupQueryKey(id) } });
  const joinMutation = useJoinGroup();
  const queryClient = useQueryClient();

  const handleJoin = () => {
    joinMutation.mutate({ id }, {
      onSuccess: () => {
        toast.success(`You joined ${group?.name}!`);
        queryClient.invalidateQueries({ queryKey: getGetGroupQueryKey(id) });
      },
      onError: () => toast.error("Failed to join group.")
    });
  };

  if (isLoading) return <div className="container max-w-4xl mx-auto px-4 py-8"><Skeleton className="h-[300px] w-full" /></div>;
  if (!group) return <div className="container mx-auto px-4 py-8 text-center">Group not found.</div>;

  return (
    <div className="container max-w-4xl mx-auto px-4 py-12">
      <div className="flex flex-col md:flex-row gap-8">
        <div className="w-full md:w-1/3 space-y-6">
          <div className="aspect-square rounded-2xl overflow-hidden bg-muted relative">
            {group.imageUrl ? (
              <img src={mediaUrl(group.imageUrl)} alt={group.name} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Users className="h-16 w-16 text-muted-foreground opacity-20" />
              </div>
            )}
          </div>
          <Card>
            <CardContent className="p-6 text-center space-y-4">
              <div className="flex items-center justify-center text-primary font-medium text-lg">
                <Users className="h-5 w-5 mr-2" />
                {group.memberCount} Members
              </div>
              <Button className="w-full" size="lg" onClick={handleJoin} disabled={joinMutation.isPending}>
                {joinMutation.isPending ? "Joining..." : "Join Group"}
              </Button>
            </CardContent>
          </Card>
        </div>
        
        <div className="flex-1 space-y-6">
          <div>
            <span className="text-primary font-medium text-sm bg-primary/10 px-3 py-1 rounded-full">{group.category}</span>
            <h1 className="text-3xl md:text-5xl font-bold tracking-tight mt-4 mb-6">{group.name}</h1>
          </div>
          <div className="prose dark:prose-invert max-w-none whitespace-pre-wrap text-lg leading-relaxed">
            {group.description}
          </div>
        </div>
      </div>
    </div>
  );
}
