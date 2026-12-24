import Link from "next/link";

import { cn } from "@/lib/utils";

/** Views of one page that each have an address of their own. */
export function LinkTabs({ label, items }: { label: string; items: { href: string; label: string; isCurrent: boolean }[] }) {
  return (
    <nav aria-label={label} className="flex gap-1 rounded-lg bg-muted p-1">
      {items.map(({ href, label, isCurrent }) => (
        <Link
          key={href}
          href={href}
          aria-current={isCurrent ? "page" : undefined}
          className={cn("flex min-h-11 flex-1 items-center justify-center rounded-md font-medium", isCurrent ? "bg-background shadow-sm" : "text-muted-foreground")}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
