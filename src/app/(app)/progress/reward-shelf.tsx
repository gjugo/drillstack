import { BadgeArt, MedalArt, TrophyArt } from "@/components/progress/art";
import { Card, CardContent } from "@/components/ui/card";
import { formatDay } from "@/domain/day";
import { badges, needed, rewards, type DoneMap } from "@/domain/rewards";
import { plural } from "@/lib/plural";

const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const days = (count: number) => plural(count, "full day");
const { medal, trophy } = needed;

export function RewardShelf({ done }: { done: DoneMap }) {
  const { trophies, medals, badges: won } = rewards(done);
  return (
    <Card>
      <CardContent className="flex flex-col gap-6">
        <Shelf title="Trophies">
          {trophies.length ? (
            trophies.map(({ period, tier, fullDays }) => (
              <Item key={period} art={<TrophyArt tier={tier} />} title={formatDay(`${period}-01`, { month: "long", year: "numeric" })} text={`${tier}, ${days(fullDays)}`} />
            ))
          ) : (
            <Item art={<TrophyArt isLocked />} title="Your first" text={`${days(trophy.bronze)} in a month`} />
          )}
        </Shelf>
        <Shelf title="Medals">
          {medals.length ? (
            medals.slice(0, 12).map(({ period, tier, fullDays }) => (
              <Item key={period} art={<MedalArt tier={tier} />} title={`Week of ${formatDay(period, { day: "numeric", month: "short" })}`} text={`${tier}, ${days(fullDays)}`} />
            ))
          ) : (
            <Item art={<MedalArt isLocked />} title="Your first" text={`${days(medal.bronze)} in a week`} />
          )}
        </Shelf>
        <Shelf title={`Badges: ${won.filter(Boolean).length} of 7 collected`}>
          {badges.map((name, i) => (
            <Item key={name} art={<BadgeArt weekday={i} isLocked={!won[i]} />} title={name} text={`${won[i] ? `${won[i]} × ` : ""}${weekdays[i]}`} />
          ))}
        </Shelf>
        <p className="text-sm text-muted-foreground">
          A full day has every section. Medals: bronze for {medal.bronze} full days in a week, silver for {medal.silver}, gold for{" "}
          {medal.gold}. Trophies: bronze for {trophy.bronze} full days in a month, silver for {trophy.silver}, gold for {trophy.gold}.
        </p>
      </CardContent>
    </Card>
  );
}

function Shelf({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="pb-3 font-semibold">{title}</h2>
      <ul className="grid grid-cols-3 gap-4 sm:grid-cols-4">{children}</ul>
    </section>
  );
}

function Item({ art, title, text }: { art: React.ReactNode; title: string; text: string }) {
  return (
    <li className="flex flex-col items-center text-center text-sm">
      {art}
      <span className="pt-1 font-medium">{title}</span>
      <span className="text-muted-foreground first-letter:uppercase">{text}</span>
    </li>
  );
}
