import { ChevronRight } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";

type Props = { href: string; title: string; meta: string; status: "New" | "Read" | "Done" };

/** A large link to one tutorial or lesson. */
export function ContentCard({ href, title, meta, status }: Props) {
  return (
    <Link
      href={href}
      className="flex min-h-11 items-center gap-3 rounded-lg border bg-background p-3 transition-colors outline-none hover:border-section focus-visible:ring-3 focus-visible:ring-section/50"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-muted-foreground">{meta}</span>
        <span className="block text-base font-medium">{title}</span>
      </span>
      <Badge variant={status === "New" ? "section" : "outline"}>{status}</Badge>
      <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
    </Link>
  );
}
