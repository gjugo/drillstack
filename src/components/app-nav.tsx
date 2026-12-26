"use client";

import { CalendarCheck, LibraryBig, Settings, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useSelectedLayoutSegments } from "next/navigation";
import { Suspense } from "react";

import { cn } from "@/lib/utils";

import { SiteName } from "./page";

/** The first one in `pages` is the address. */
const places = [
  { label: "Today", icon: CalendarCheck, pages: ["home", "review", "mix"] },
  { label: "Library", icon: LibraryBig, pages: ["tutorials", "coding", "design"] },
  { label: "Progress", icon: TrendingUp, pages: ["progress", "leaderboard"] },
  { label: "Settings", icon: Settings, pages: ["settings", "admin"] },
];

type Props = { current?: string; isTask: boolean };

/** At the bottom of a phone, in reach of the thumb. It leaves the room to the task while there is one. */
export const AppNav = () => (
  // Only the pages of one item have to wait for their address, and each of them is a task.
  <Suspense fallback={<Nav isTask />}>
    <CurrentNav />
  </Suspense>
);

function CurrentNav() {
  const [page, item] = useSelectedLayoutSegments();
  return <Nav current={page} isTask={["review", "mix", "welcome"].includes(page) || (item !== undefined && page !== "admin")} />;
}

function Nav({ current = "", isTask }: Props) {
  return (
    <nav
      aria-label="Main"
      className={cn(
        "z-20 flex bg-background max-md:sticky max-md:bottom-0 max-md:order-last max-md:border-t-2 max-md:border-foreground md:sheet-columns md:h-16 md:items-center md:gap-8 md:px-margin",
        isTask && "max-md:hidden",
      )}
    >
      <SiteName href="/home" className="mr-auto max-md:hidden" />
      {places.map(({ label, icon: Icon, pages }) => (
        <Link
          key={label}
          href={`/${pages[0]}`}
          aria-current={pages.includes(current) ? "page" : undefined}
          className="flex items-center justify-center font-bold active:bg-press aria-[current=page]:bg-foreground aria-[current=page]:text-background max-md:h-15 max-md:flex-1 max-md:flex-col max-md:gap-0.5 max-md:text-sm max-md:outline-current max-md:-outline-offset-4 md:min-h-11 md:px-3 md:text-lg md:outline-offset-4"
        >
          <Icon aria-hidden className="size-5 md:hidden" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
