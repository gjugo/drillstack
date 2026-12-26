import { Heading } from "@/components/page";
import { BadgeArt, MedalArt, TrophyArt } from "@/components/progress/art";
import { formatDay } from "@/domain/day";
import { badges, needed, rewards, type DoneMap } from "@/domain/rewards";
import { plural } from "@/lib/plural";

const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const days = (count: number) => plural(count, "full day");
const { medal, trophy } = needed;

export function RewardShelf({ done }: { done: DoneMap }) {
  const { trophies, medals, badges: won } = rewards(done);
  return (
    <div className="flex flex-col gap-8">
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
        <p className="text-muted-foreground">
          On a full day everything there is to do that day is done. Medals: bronze for {medal.bronze} full days in a week, silver for {medal.silver}, gold for{" "}
          {medal.gold}. Trophies: bronze for {trophy.bronze} full days in a month, silver for {trophy.silver}, gold for {trophy.gold}.
        </p>
    </div>
  );
}

function Shelf({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t-2 border-foreground pt-4">
      <Heading size="sm" className="pb-4">
        {title}
      </Heading>
      <ul className="grid grid-cols-3 gap-4 sm:grid-cols-4">{children}</ul>
    </section>
  );
}

function Item({ art, title, text }: { art: React.ReactNode; title: string; text: string }) {
  return (
    <li className="flex flex-col items-start text-sm">
      {art}
      <span className="pt-2 text-base leading-tight font-bold">{title}</span>
      <span className="text-muted-foreground first-letter:uppercase">{text}</span>
    </li>
  );
}
