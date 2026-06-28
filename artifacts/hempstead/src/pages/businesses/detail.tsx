import { mediaUrl } from "@/lib/utils";
import { useGetBusiness, useRecordIntent, useListReviews, useCreateReview, useCreateReport, getGetBusinessQueryKey, getListReviewsQueryKey } from "@workspace/api-client-react";
import { useParams, Link } from "wouter";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MapPin, Phone, Globe, Clock, Star, Building2, CheckCircle2, Eye, ShoppingBag, Flag, Award } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const reviewSchema = z.object({
  authorName: z.string().min(1, "Name is required"),
  rating: z.number().min(1).max(5),
  comment: z.string().min(1, "Comment is required"),
});

export default function BusinessDetail() {
  const params = useParams();
  const id = Number(params.id);
  const { data: biz, isLoading } = useGetBusiness(id, { query: { enabled: !!id, queryKey: getGetBusinessQueryKey(id) } });
  const { data: reviews, isLoading: reviewsLoading } = useListReviews(id, { query: { enabled: !!id, queryKey: getListReviewsQueryKey(id) } });
  
  const recordIntent = useRecordIntent();
  const createReview = useCreateReview();
  const createReport = useCreateReport();
  const queryClient = useQueryClient();
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");

  const form = useForm<z.infer<typeof reviewSchema>>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { authorName: "", rating: 5, comment: "" }
  });

  const handleIntent = (type: 'interested' | 'visiting' | 'contacted' | 'ready_to_buy') => {
    recordIntent.mutate({ id, data: { type } }, {
      onSuccess: () => toast.success("Action recorded!")
    });
  };

  const handleReport = () => {
    if (!reportReason.trim()) {
      toast.error("Please describe the issue.");
      return;
    }
    createReport.mutate(
      { data: { targetType: "business", targetId: id, reason: reportReason.trim() } },
      {
        onSuccess: () => {
          toast.success("Report submitted. Thank you.");
          setReportReason("");
          setReportOpen(false);
        },
        onError: () => toast.error("You must be signed in to report content."),
      }
    );
  };

  const onSubmitReview = (data: z.infer<typeof reviewSchema>) => {
    createReview.mutate({ id, data }, {
      onSuccess: () => {
        toast.success("Review submitted!");
        form.reset();
        queryClient.invalidateQueries({ queryKey: getListReviewsQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getGetBusinessQueryKey(id) });
      },
      onError: () => toast.error("Failed to submit review.")
    });
  };

  if (isLoading) return <div className="container mx-auto px-4 py-8"><Skeleton className="h-[400px] w-full" /></div>;
  if (!biz) return <div className="container mx-auto px-4 py-8 text-center">Business not found.</div>;

  return (
    <div className="pb-16">
      <div className="w-full h-64 md:h-96 bg-muted relative">
        {biz.imageUrl ? (
          <img src={mediaUrl(biz.imageUrl)} alt={biz.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Building2 className="h-16 w-16 text-muted-foreground opacity-20" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-background to-transparent" />
      </div>

      <div className="container mx-auto px-4 -mt-32 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <div>
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <span className="text-primary font-bold bg-primary/10 px-3 py-1 rounded-full text-sm">{biz.category}</span>
                {biz.verified && (
                  <span className="flex items-center text-secondary text-sm font-medium bg-secondary/10 px-3 py-1 rounded-full">
                    <CheckCircle2 className="h-4 w-4 mr-1" /> Verified
                  </span>
                )}
                {biz.chamberSourceId && (
                  <span className="flex items-center text-amber-700 text-sm font-medium bg-amber-50 border border-amber-200 px-3 py-1 rounded-full">
                    <Award className="h-4 w-4 mr-1" /> Chamber Member
                  </span>
                )}
              </div>
              <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-2">{biz.name}</h1>
              <div className="flex items-center gap-4 text-muted-foreground">
                <div className="flex items-center">
                  <Star className="h-5 w-5 fill-secondary text-secondary mr-1" />
                  <span className="font-bold text-foreground mr-1">{biz.rating.toFixed(1)}</span>
                  <span>({biz.reviewCount} reviews)</span>
                </div>
                {biz.priceRange && <span>• {biz.priceRange}</span>}
              </div>
            </div>

            <Card>
              <CardContent className="p-6">
                <h2 className="text-xl font-bold mb-4">About</h2>
                <p className="text-muted-foreground whitespace-pre-wrap leading-relaxed">{biz.description}</p>
              </CardContent>
            </Card>

            {biz.services && biz.services.length > 0 && (
              <Card>
                <CardContent className="p-6">
                  <h2 className="text-xl font-bold mb-4">Services</h2>
                  <div className="flex flex-wrap gap-2">
                    {biz.services.map(service => (
                      <span key={service} className="bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full text-sm font-medium">
                        {service}
                      </span>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Reviews Section */}
            <div className="space-y-6 pt-8 border-t">
              <h2 className="text-2xl font-bold">Reviews</h2>
              
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Write a Review</CardTitle>
                </CardHeader>
                <CardContent>
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmitReview)} className="space-y-4">
                      <FormField control={form.control} name="authorName" render={({ field }) => (
                        <FormItem><FormLabel>Your Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                      )} />
                      <FormField control={form.control} name="rating" render={({ field }) => (
                        <FormItem><FormLabel>Rating (1-5)</FormLabel><FormControl>
                          <Input type="number" min="1" max="5" {...field} onChange={e => field.onChange(Number(e.target.value))} />
                        </FormControl><FormMessage /></FormItem>
                      )} />
                      <FormField control={form.control} name="comment" render={({ field }) => (
                        <FormItem><FormLabel>Review</FormLabel><FormControl><Textarea {...field} /></FormControl><FormMessage /></FormItem>
                      )} />
                      <Button type="submit" disabled={createReview.isPending}>
                        {createReview.isPending ? "Submitting..." : "Submit Review"}
                      </Button>
                    </form>
                  </Form>
                </CardContent>
              </Card>

              <div className="space-y-4">
                {reviewsLoading ? <Skeleton className="h-32 w-full" /> : 
                  reviews?.length === 0 ? <p className="text-muted-foreground text-center py-8">No reviews yet. Be the first!</p> :
                  reviews?.map(review => (
                    <Card key={review.id}>
                      <CardContent className="p-6">
                        <div className="flex justify-between items-start mb-2">
                          <span className="font-semibold">{review.authorName}</span>
                          <div className="flex text-secondary">
                            {Array(review.rating).fill(0).map((_, i) => <Star key={i} className="h-4 w-4 fill-current" />)}
                          </div>
                        </div>
                        <p className="text-muted-foreground mb-4">{review.comment}</p>
                        {review.ownerResponse && (
                          <div className="bg-muted p-4 rounded-lg text-sm border-l-4 border-primary">
                            <span className="font-bold block mb-1">Response from owner</span>
                            <span className="text-muted-foreground">{review.ownerResponse}</span>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))
                }
              </div>
            </div>

          </div>

          <div className="space-y-6">
            <Card className="border-primary/20 shadow-md">
              <CardContent className="p-6 space-y-6">
                <div className="space-y-4">
                  <Button variant="outline" className="w-full" size="lg" onClick={() => handleIntent('interested')}>
                    <Eye className="mr-2 h-4 w-4" /> I'm Checking It Out
                  </Button>
                  <Button className="w-full" size="lg" onClick={() => handleIntent('visiting')}>
                    <MapPin className="mr-2 h-4 w-4" /> I'm Visiting Today
                  </Button>
                  <Button variant="outline" className="w-full" size="lg" onClick={() => handleIntent('ready_to_buy')}>
                    <ShoppingBag className="mr-2 h-4 w-4" /> I Made a Purchase
                  </Button>
                </div>

                <div className="space-y-4 pt-4 border-t">
                  <div className="flex items-start gap-3 text-sm">
                    <MapPin className="h-5 w-5 text-muted-foreground mt-0.5" />
                    <span>{biz.address}</span>
                  </div>
                  {biz.phone && (
                    <div className="flex items-center gap-3 text-sm">
                      <Phone className="h-5 w-5 text-muted-foreground" />
                      <a href={`tel:${biz.phone}`} className="hover:text-primary hover:underline" onClick={() => handleIntent('contacted')}>{biz.phone}</a>
                    </div>
                  )}
                  {biz.website && (
                    <div className="flex items-center gap-3 text-sm">
                      <Globe className="h-5 w-5 text-muted-foreground" />
                      <a href={biz.website} target="_blank" rel="noopener noreferrer" className="hover:text-primary hover:underline" onClick={() => handleIntent('contacted')}>{biz.website.replace(/^https?:\/\//, '')}</a>
                    </div>
                  )}
                  {biz.hours && (
                    <div className="flex items-start gap-3 text-sm">
                      <Clock className="h-5 w-5 text-muted-foreground mt-0.5" />
                      <span className="whitespace-pre-wrap">{biz.hours}</span>
                    </div>
                  )}
                </div>

                {!biz.claimed && (
                  <div className="pt-6 border-t">
                    <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-lg text-center">
                      <h3 className="font-semibold mb-2">Own this business?</h3>
                      <p className="text-sm text-muted-foreground mb-4">Claim this listing to manage your page and respond to reviews.</p>
                      <Link href={`/businesses/${biz.id}/claim`}>
                        <Button variant="outline" className="w-full">Claim Listing</Button>
                      </Link>
                    </div>
                  </div>
                )}

                <div className="pt-4 border-t">
                  {reportOpen ? (
                    <div className="space-y-3">
                      <label className="text-sm font-medium">Report this listing</label>
                      <Textarea
                        placeholder="Describe the issue (incorrect info, spam, etc.)"
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value)}
                      />
                      <div className="flex gap-2">
                        <Button size="sm" onClick={handleReport} disabled={createReport.isPending}>
                          {createReport.isPending ? "Submitting..." : "Submit Report"}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setReportOpen(false)}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full text-muted-foreground"
                      onClick={() => setReportOpen(true)}
                    >
                      <Flag className="mr-2 h-4 w-4" /> Report this listing
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
