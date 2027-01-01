import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { WakingBadge } from "@/components/day-gold";
import { GuestNote } from "@/components/guest-note";
import { DayWord } from "@/components/letters";
import { Heading, Page, PageTitle } from "@/components/page";
import { BadgeArt, badgeName } from "@/components/progress/art";
import { Figures } from "@/components/progress/figures";
import { WeekStrip } from "@/components/progress/week-strip";
import { buttonVariants } from "@/components/ui/button";
import { sections, type SectionId } from "@/config/sections";
import { formatDay, weekday } from "@/domain/day";
import { isFullDay, sectionsDone } from "@/domain/rewards";
import { partHref } from "@/lib/part-href";
import { plural } from "@/lib/plural";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { getTodaysParts } from "@/services/today";
import { getSettings, hasSettings } from "@/services/users";

export const metadata: Metadata = { title: "Today" };

/** Under a quiz that waits. The others show the title of their tutorial or lesson. */
const about: Partial<Record<SectionId, string>> = { review: "What your tutorials taught you", mix: "Questions on everything" };

const empty: Record<SectionId, string> = {
  review: "Nothing to repeat yet",
  tutorial: "Nothing new for your topics",
  mix: "No questions for your areas",
  code: "Nothing new for your areas",
  design: "Nothing new for your clouds",
};

/** On hover it points the way; a finger never sees that. */
const arrow = "transition-[translate] motion-safe:group-hover:translate-x-1";

export default async function HomePage() {
  const user = await requireUser();
  const [hasStarted, { quiet }, { progress, parts, available, next }] = await Promise.all([hasSettings(user.id), getSettings(user.id), getTodaysParts(user.id)]);
  if (!hasStarted) redirect("/welcome");
  const { today, done, points, streak } = progress;
  const count = sectionsDone(done, today);
  const left = available - count;
  const isFull = isFullDay(done, today);
  const shares = Object.fromEntries(sections.map(({ id }) => [id, parts[id].share])) as Record<SectionId, number>;
  const badge = badgeName(weekday(today));

  return (
    <Page className="max-w-none gap-5 lg:grid lg:grid-cols-[calc(var(--cell)*11)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-cell">
      <div className="flex flex-col gap-4 lg:gap-6">
        <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <PageTitle>Today</PageTitle>
          <p className="font-medium">{formatDay(today, { weekday: "long", day: "numeric", month: "long" })}</p>
        </header>
        <DayWord shares={shares} isFull={isFull} quiet={quiet} />
        <div className="flex items-center gap-3">
          <WakingBadge isFull={isFull} quiet={quiet}>
            <BadgeArt weekday={weekday(today)} isLocked={!isFull} className="size-12" />
          </WakingBadge>
          <div className="leading-snug">
            <p className="font-bold">{isFull ? "Everything done. A perfect day!" : left ? `${count} of ${available} done, ${plural(left, "section")} to go.` : "Nothing left to do today."}</p>
            <p>{isFull ? `${badge} badge earned!` : `A full day earns the ${badge} badge.`}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <ul className="flex flex-col gap-1">
          {sections.map(({ id, title, href }) => {
            const { share, isReady, item, isUsedUp } = parts[id];
            const isDone = share === 1;
            const isNext = id === next;
            const text = item?.title ?? (isUsedUp ? "The next one comes tomorrow" : (isReady ? about : empty)[id]);
            const hasColour = isReady && !isDone;
            return (
              <li key={id} data-section={id}>
                <Link
                  href={isDone ? href : partHref({ href }, item)}
                  className={cn(
                    "group flex min-h-16 items-center gap-4 border-2 border-band px-4 py-2 transition-colors active:duration-0",
                    hasColour ? "bg-band text-white hover:bg-band-hover active:bg-band-press" : "bg-background hover:bg-muted active:bg-press",
                    isNext && "min-h-28 py-4 lg:min-h-36",
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className={cn("block font-extrabold tracking-[-0.02em]", isNext ? "text-2xl leading-tight" : "text-lg leading-snug", !hasColour && "text-section")}>{title}</span>
                    <span className={cn("block leading-snug", isNext ? "text-pretty" : "truncate text-sm")}>{isDone ? "Done" : text}</span>
                  </span>
                  {isNext ? (
                    <span className={cn(buttonVariants({ variant: "paper", size: "lg" }))}>
                      {share > 0 ? "Go on" : "Start"}
                      <ArrowRight aria-hidden className={cn("size-5", arrow)} />
                    </span>
                  ) : isDone ? (
                    <Check aria-hidden className="size-6 shrink-0 stroke-3 text-section" />
                  ) : (
                    hasColour && <ArrowRight aria-hidden className={cn("size-5 shrink-0", arrow)} />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
        {user.isAnonymous && (
          <GuestNote>
            Hello <strong>{user.name}</strong>! As a guest you get one of everything a day. With an account you can read and practise as much as
            you like, and choose your own name for the leaderboard.
          </GuestNote>
        )}
      </div>

      <section aria-labelledby="week" className="flex flex-wrap items-end justify-between gap-x-6 gap-y-5 border-t-2 border-foreground pt-4 lg:mt-3">
        <div className="flex min-w-60 flex-1 flex-col gap-3">
          <Heading size="sm" id="week">
            This week
          </Heading>
          <WeekStrip today={today} done={done} />
        </div>
        <Figures
          className="grid-cols-[auto_auto] gap-6"
          items={[
            { label: "points", value: points },
            { label: "day streak", value: streak.current },
          ]}
        />
      </section>
    </Page>
  );
}
