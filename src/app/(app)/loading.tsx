import { Page } from "@/components/page";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <Page aria-busy>
      <p className="sr-only">Loading…</p>
      <Skeleton className="h-28" />
      <Skeleton className="h-52" />
      <Skeleton className="h-52" />
    </Page>
  );
}
