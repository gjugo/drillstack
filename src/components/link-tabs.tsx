import Link from "next/link";

import { tabClass } from "@/components/ui/tab-class";

/** Views of one page that each have an address of their own. */
export function LinkTabs({ label, items }: { label: string; items: { href: string; label: string; isCurrent: boolean }[] }) {
  return (
    <nav aria-label={label} className="flex border-2 border-foreground">
      {items.map(({ href, label, isCurrent }) => (
        <Link
          key={href}
          href={href}
          aria-current={isCurrent ? "page" : undefined}
          className={tabClass(isCurrent)}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
