import { StarArt } from "@/components/progress/art";
import { Card, CardContent } from "@/components/ui/card";
import { sections } from "@/config/sections";
import { addDays, formatDay, weekOf } from "@/domain/day";
import { cn } from "@/lib/utils";

import { Goal, PeriodNav, Summary, type PeriodProps } from "./summary";

export function WeekView({ back, ...progress }: PeriodProps) {
  const { today, done } = progress;
  const week = weekOf(addDays(today, -7 * back));
  const short = { day: "numeric", month: "short" } as const;
  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <PeriodNav view="week" back={back} title={back ? `${formatDay(week[0], short)} – ${formatDay(week[6], short)}` : "This week"} />
        <table className="w-full table-fixed text-center">
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th className="w-[26%]">
                <span className="sr-only">Section</span>
              </th>
              {week.map((day) => (
                <th key={day} scope="col" aria-current={day === today ? "date" : undefined} className={cn("pb-1 font-normal", day === today && "font-semibold text-foreground")}>
                  <span aria-hidden>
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
                <th scope="row" className="pr-2 text-left text-xs leading-tight font-medium text-section">
                  {title}
                </th>
                {week.map((day) => {
                  const isDone = done.get(day)?.has(id);
                  return (
                    <td key={day} className="p-0.5">
                      <span className={cn("mx-auto grid aspect-square max-w-10 place-items-center rounded-md", isDone ? "bg-section" : "bg-muted", day > today && "opacity-40")}>
                        {isDone && <StarArt className="size-2/3" />}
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
      </CardContent>
    </Card>
  );
}
