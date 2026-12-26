import { Page } from "@/components/page";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <Page aria-busy>
      <p className="sr-only">Loading…</p>
      <Skeleton className="h-10 w-1/2" />
      <Skeleton className="h-24" />
      <Skeleton className="h-72" />
    </Page>
  );
}
