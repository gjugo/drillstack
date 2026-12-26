import Link from "next/link";

import { cn } from "@/lib/utils";

/** Views of one page that each have an address of their own. */
export function LinkTabs({ label, items }: { label: string; items: { href: string; label: string; isCurrent: boolean }[] }) {
  return (
    <nav aria-label={label} className="flex border-2 border-foreground">
      {items.map(({ href, label, isCurrent }) => (
        <Link
          key={href}
          href={href}
          aria-current={isCurrent ? "page" : undefined}
          className={cn("flex min-h-12 flex-1 items-center justify-center px-2 text-center leading-tight font-bold outline-current -outline-offset-4", isCurrent ? "bg-foreground text-background" : "hover:bg-muted active:bg-press")}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
