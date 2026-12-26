import { DayCells } from "@/components/progress/day-cells";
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
    <div className="flex flex-col gap-5">
      <PeriodNav view="month" back={back} title={formatDay(days[0], { month: "long", year: "numeric" })} />
      <div className="grid grid-cols-7 gap-1">
        {["M", "T", "W", "T", "F", "S", "S"].map((name, i) => (
          <span key={i} aria-hidden className="text-center text-sm font-bold">
            {name}
          </span>
        ))}
        {Array.from({ length: weekday(days[0]) }, (_, i) => (
          <span key={i} />
        ))}
        {days.map((day) => {
          const isFull = isFullDay(done, day);
          return (
            <div
              key={day}
              className={cn(
                "flex aspect-square flex-col justify-between border-2 p-1",
                isFull ? "border-gold bg-gold text-ink" : "border-border",
                day === today && "border-foreground",
                day > today && "border-dashed text-muted-foreground",
              )}
            >
              <span aria-hidden className="leading-none font-bold tabular-nums">
                {Number(day.slice(8))}
              </span>
              {!isFull && day <= today && <DayCells done={done.get(day)?.parts} className="h-2 flex-1" />}
              <span className="sr-only">
                {formatDay(day, { day: "numeric", month: "long" })}: {day > today ? "still to come" : isFull ? "a full day" : `${sectionsDone(done, day)} of ${sections.length} done`}
              </span>
            </div>
          );
        })}
      </div>
      <p className="text-muted-foreground">Each day shows the sections finished in their colours; on a gold day everything there was to do is done.</p>
      <Goal prize="trophy" period={days} done={done} today={today} />
      <Summary word="month" period={days} before={daysOfMonth(addMonths(month, -1))} {...progress} />
    </div>
  );
}
