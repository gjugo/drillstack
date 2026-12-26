import type { SectionId } from "@/config/sections";

import { SectionPage } from "./page";
import { Skeleton } from "./ui/skeleton";

/** The band is there at once, in its colour; only the words are still on their way. */
export const SectionLoading = ({ section }: { section: SectionId }) => (
  <SectionPage
    section={section}
    aria-busy
    band={
      <>
        <p className="sr-only">Loading…</p>
        <Skeleton className="h-9 w-4/5 bg-white/25" />
        <Skeleton className="h-6 w-1/2 bg-white/25" />
      </>
    }
  >
    <Skeleton className="h-14" />
    <Skeleton className="h-14" />
    <Skeleton className="h-14" />
  </SectionPage>
);
