import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { MedalArt, TrophyArt } from "@/components/progress/art";
import { buttonVariants } from "@/components/ui/button";
import type { Day } from "@/domain/day";
import { isFullDay, sectionsDone, standing, type DoneMap } from "@/domain/rewards";
import type { getAccuracy, getProgress } from "@/services/progress";

export type PeriodProps = Pick<Awaited<ReturnType<typeof getProgress>>, "today" | "days" | "done"> & { back: number };

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

export function PeriodNav({ view, back, title }: { view: "week" | "month"; back: number; title: string }) {
  const link = (to: number) => `/progress?view=${view}&back=${to}`;
  const button = buttonVariants({ variant: "ghost", size: "icon" });
  return (
    <div className="flex items-center justify-between">
      <Link href={link(back + 1)} scroll={false} className={button} aria-label={`Previous ${view}`}>
        <ChevronLeft aria-hidden />
      </Link>
      <h2 className="text-lg font-semibold">{title}</h2>
      {back > 0 ? (
        <Link href={link(back - 1)} scroll={false} className={button} aria-label={`Next ${view}`}>
          <ChevronRight aria-hidden />
        </Link>
      ) : (
        <span className="size-11" />
      )}
    </div>
  );
}

/** How far the medal of a week or the trophy of a month is. */
export function Goal({ prize, period, done, today }: { prize: "medal" | "trophy"; period: Day[]; done: DoneMap; today: Day }) {
  const fullDays = period.filter((day) => isFullDay(done, day)).length;
  const { won, next, daysForNext } = standing(prize, fullDays);
  const isOver = period.at(-1)! < today;
  const Art = prize === "medal" ? MedalArt : TrophyArt;
  const title = isOver
    ? won
      ? `${won} ${prize}`
      : `No ${prize} this time`
    : !next
      ? `Gold ${prize}!`
      : won
        ? `${won} ${prize} won. Next: ${next}`
        : `Win the ${next} ${prize}`;
  const isOpen = !isOver && daysForNext !== undefined;
  return (
    <div className="flex items-center gap-3">
      <Art tier={won} isLocked={!won} />
      <div className="flex-1">
        <p className="font-medium first-letter:uppercase">{title}</p>
        <p className="text-sm text-muted-foreground">
          {isOpen ? `${plural(daysForNext - fullDays, "more full day")} (${fullDays} of ${daysForNext}).` : `${plural(fullDays, "full day")}.`}
        </p>
        {isOpen && (
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
            <div className="h-full bg-gold" style={{ width: `${(fullDays / daysForNext) * 100}%` }} />
          </div>
        )}
      </div>
    </div>
  );
}

/** Figures of a period, compared with the one before up to the same day. */
export function Summary({ word, period, before, days, done, today }: { word: string; period: Day[]; before: Day[] } & Omit<PeriodProps, "back">) {
  const rows = new Map(days.map((d) => [d.day, d]));
  const add = (list: Day[], value: (day: Day) => number) => list.reduce((sum, day) => sum + value(day), 0);
  const isRunning = period.includes(today);
  const past = period.filter((day) => day <= today);
  const finished = add(past, (day) => sectionsDone(done, day));
  const difference = finished - add(isRunning ? before.slice(0, past.length) : before, (day) => sectionsDone(done, day));
  const answered = add(past, (day) => rows.get(day)?.answered ?? 0);
  const correct = add(past, (day) => rows.get(day)?.correct ?? 0);
  const figures = [
    { label: "sections", value: finished },
    { label: "active days", value: past.filter((day) => sectionsDone(done, day)).length },
    { label: "questions", value: answered },
    { label: "right", value: answered ? `${Math.round((100 * correct) / answered)} %` : "–" },
    { label: "points", value: add(past, (day) => rows.get(day)?.points ?? 0) },
  ];
  const when = isRunning ? `at this point the ${word} before` : `the ${word} before`;
  return (
    <div className="flex flex-col gap-3 border-t pt-4">
      <dl className="grid grid-cols-3 gap-3 sm:grid-cols-5">
        {figures.map(({ label, value }) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted-foreground">
        {difference === 0
          ? `As many sections as ${when}.`
          : `${plural(Math.abs(difference), `${difference > 0 ? "more" : "fewer"} section`)} than ${when}.`}
      </p>
    </div>
  );
}

export function Accuracy({ tracks }: { tracks: Awaited<ReturnType<typeof getAccuracy>> }) {
  if (!tracks.length) return null;
  return (
    <section className="flex flex-col gap-3" aria-labelledby="accuracy">
      <h2 id="accuracy" className="text-lg font-semibold">
        Accuracy by area
      </h2>
      <ul className="flex flex-col gap-3">
        {tracks.map(({ id, title, right, answered }) => {
          const share = Math.round((100 * right) / answered);
          return (
            <li key={id} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm">
              <span className="font-medium">{title}</span>
              <span className="text-muted-foreground tabular-nums">
                {share} % of {answered}
              </span>
              <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                <span className="block h-full bg-primary" style={{ width: `${share}%` }} />
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
