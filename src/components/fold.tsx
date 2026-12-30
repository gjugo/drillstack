"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";

type Props = { title: React.ReactNode; /** Only how it begins. */ open?: boolean; children: React.ReactNode };

/** Something that is needed now and then: one line until it is opened. */
export function Fold({ title, open, children }: Props) {
  // A choice inside refreshes the page, and that must not close the fold under the user's finger.
  const [isOpenAtFirst] = useState(open);
  return (
    <details className="border-y details-content:opacity-0 details-content:transition-opacity open:details-content:opacity-100" open={isOpenAtFirst}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-2 font-bold [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">{title}</span>
        {/* Only its own fold turns it, not an open one around that. */}
        <ChevronDown aria-hidden className="size-5 shrink-0 transition-transform [[open]>summary>&]:rotate-180" />
      </summary>
      <div className="flex flex-col gap-4 pt-1 pb-5">{children}</div>
    </details>
  );
}

/** Folds below each other, with one line between two of them. */
export const Folds = ({ className, ...props }: React.ComponentProps<"div">) => <div className={cn("flex flex-col [&>details+details]:border-t-0", className)} {...props} />;
