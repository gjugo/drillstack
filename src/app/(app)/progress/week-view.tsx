import { sections } from "@/config/sections";
import { addDays, formatDay, weekOf } from "@/domain/day";
import { cn } from "@/lib/utils";

import { Goal, PeriodNav, Summary, type PeriodProps } from "./summary";

export function WeekView({ back, ...progress }: PeriodProps) {
  const { today, done } = progress;
  const week = weekOf(addDays(today, -7 * back));
  const short = { day: "numeric", month: "short" } as const;
  return (
    <div className="flex flex-col gap-5">
      <PeriodNav view="week" back={back} title={back ? `${formatDay(week[0], short)} – ${formatDay(week[6], short)}` : "This week"} />
      <table className="w-full table-fixed text-center">
        <thead>
          <tr>
            <th className="w-[26%]">
              <span className="sr-only">Section</span>
            </th>
            {week.map((day) => (
              <th key={day} scope="col" aria-current={day === today ? "date" : undefined} className="px-0.5 pb-1 text-sm leading-tight font-medium">
                <span aria-hidden className={cn("block py-1 tabular-nums", day === today && "bg-foreground font-bold text-background")}>
                  {formatDay(day, { weekday: "narrow" })}
                  <br />
                  {Number(day.slice(8))}
                </span>
                <span className="sr-only">{formatDay(day, { weekday: "long" })}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sections.map(({ id, title }) => (
            <tr key={id} data-section={id}>
              <th scope="row" className="pr-2 text-left text-sm leading-tight font-bold text-section">
                {title}
              </th>
              {week.map((day) => {
                const isDone = done.get(day)?.parts.has(id);
                return (
                  <td key={day} className="p-0.5">
                    <span className={cn("block aspect-square", isDone ? "bg-band" : "border-2", day > today && "border-dashed")}>
                      <span className="sr-only">{isDone ? "done" : day > today ? "still to come" : "not done"}</span>
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <Goal prize="medal" period={week} done={done} today={today} />
      <Summary word="week" period={week} before={week.map((day) => addDays(day, -7))} {...progress} />
    </div>
  );
}
