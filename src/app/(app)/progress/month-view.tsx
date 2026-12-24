import { Ring } from "@/components/progress/ring";
import { Card, CardContent } from "@/components/ui/card";
import { sections } from "@/config/sections";
import { addMonths, daysOfMonth, formatDay, monthOf, weekday } from "@/domain/day";
import { isFullDay, sectionsDone } from "@/domain/rewards";
import { cn } from "@/lib/utils";

import { Goal, PeriodNav, Summary, type PeriodProps } from "./summary";

export function MonthView({ back, ...progress }: PeriodProps) {
  const { today, done } = progress;
  const month = addMonths(monthOf(today), -back);
  const days = daysOfMonth(month);
  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <PeriodNav view="month" back={back} title={formatDay(days[0], { month: "long", year: "numeric" })} />
        <div className="grid grid-cols-7 gap-1 text-center">
          {["M", "T", "W", "T", "F", "S", "S"].map((name, i) => (
            <span key={i} aria-hidden className="text-xs text-muted-foreground">
              {name}
            </span>
          ))}
          {Array.from({ length: weekday(days[0]) }, (_, i) => (
            <span key={i} />
          ))}
          {days.map((day) => {
            const count = sectionsDone(done, day);
            const isFull = isFullDay(done, day);
            return (
              <Ring key={day} share={isFull ? 0 : count / sections.length} className={cn("mx-auto size-10", day > today && "opacity-40", isFull && "rounded-full bg-gold text-black")}>
                <span aria-hidden className={cn("text-sm tabular-nums", day === today && "font-bold underline")}>
                  {Number(day.slice(8))}
                </span>
                <span className="sr-only">
                  {formatDay(day, { day: "numeric", month: "long" })}: {day > today ? "still to come" : `${count} of ${sections.length} done`}
                </span>
              </Ring>
            );
          })}
        </div>
        <p className="text-sm text-muted-foreground">Each ring fills with the sections finished that day; a gold day has all of them.</p>
        <Goal prize="trophy" period={days} done={done} today={today} />
        <Summary word="month" period={days} before={daysOfMonth(addMonths(month, -1))} {...progress} />
      </CardContent>
    </Card>
  );
}
