import { sections } from "@/config/sections";
import { formatDay, weekOf, type Day } from "@/domain/day";
import { isFullDay, sectionsDone, type DoneMap } from "@/domain/rewards";
import { cn } from "@/lib/utils";

/** The week of `today` with five cells for each day, in gold when the day is full. */
export function WeekStrip({ today, done }: { today: Day; done: DoneMap }) {
  return (
    <ol className="grid max-w-sm grid-cols-7 gap-1 text-center text-sm font-bold">
      {weekOf(today).map((day) => {
        const isFull = isFullDay(done, day);
        const count = isFull ? "a full day" : day > today ? "still to come" : `${sectionsDone(done, day)} of ${sections.length} parts`;
        return (
          <li key={day} aria-current={day === today ? "date" : undefined}>
            <span aria-hidden className="flex flex-col gap-0.5">
              {sections.map(({ id }) => (
                <span key={id} data-section={id} className={cn("h-3", isFull ? "bg-gold" : done.get(day)?.parts.has(id) ? "bg-band" : "bg-foreground/15")} />
              ))}
              <span className={cn("mt-0.5", day === today && "bg-foreground text-background")}>{formatDay(day, { weekday: "narrow" })}</span>
            </span>
            <span className="sr-only">
              {formatDay(day, { weekday: "long" })}: {count}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
