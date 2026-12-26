import { ArrowRight } from "lucide-react";
import { Suspense } from "react";

import { LinkButton } from "@/components/link-button";
import { Skeleton } from "@/components/ui/skeleton";
import { partHref } from "@/lib/part-href";
import { getNextPart } from "@/services/today";

/** The way on after a finished part: to the next one of the day, or back to Today when nothing is left. */
export const NextPart = ({ userId }: { userId: string }) => (
  <Suspense fallback={<Skeleton className="h-14 flex-1" />}>
    <NextLink userId={userId} />
  </Suspense>
);

async function NextLink({ userId }: { userId: string }) {
  const part = await getNextPart(userId);
  return (
    <LinkButton data-section={part?.id} href={part ? partHref(part, part.item) : "/home"} variant="section" size="lg" className="min-w-0 flex-1">
      <span className="truncate">{part?.title ?? "Back to today"}</span>
      {part && <ArrowRight aria-hidden className="size-5" />}
    </LinkButton>
  );
}
