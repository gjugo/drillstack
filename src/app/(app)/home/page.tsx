import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { GuestNote } from "@/components/guest-note";
import { Page, PageTitle } from "@/components/page";
import { BadgeArt, badgeName, StarArt } from "@/components/progress/art";
import { Ring } from "@/components/progress/ring";
import { sectionIcons } from "@/components/section-icon";
import { LinkButton } from "@/components/link-button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { sections, type SectionId } from "@/config/sections";
import { weekday } from "@/domain/day";
import { sectionsDone } from "@/domain/rewards";
import { plural } from "@/lib/plural";
import { requireUser } from "@/lib/session";
import { getLessons, getTutorials } from "@/services/learning";
import { getProgress } from "@/services/progress";
import { getQuizShares } from "@/services/quiz";
import { hasSettings } from "@/services/users";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage() {
  const user = await requireUser();
  const [hasStarted, progress, shares, tutorials, code, design] = await Promise.all([
    hasSettings(user.id),
    getProgress(user.id),
    getQuizShares(user.id),
    getTutorials(user.id),
    getLessons(user.id, "code"),
    getLessons(user.id, "design"),
  ]);
  if (!hasStarted) redirect("/welcome");
  const { today, done, points, streak } = progress;
  const finished = done.get(today);
  const share = (id: SectionId) => (finished?.has(id) ? 1 : id === "review" || id === "mix" ? shares[id] : 0);
  const count = sectionsDone(done, today);
  const left = sections.length - count;

  const lesson = (id: SectionId, next: { title: string } | null, empty: string) =>
    next?.title ?? (user.isAnonymous && finished?.has(id) ? "Done for today. A guest’s next one comes tomorrow." : empty);
  const texts: Record<SectionId, string> = {
    review: "Questions on what your tutorials taught you.",
    tutorial: lesson("tutorial", tutorials.next, "Nothing new is ready for your topics."),
    mix: "Interview practice on everything, with one open design prompt.",
    code: lesson("code", code.next, "No new example is ready for your areas."),
    design: lesson("design", design.next, "No new design is ready for your clouds."),
  };
  const action = (id: SectionId) => {
    const value = share(id);
    return value === 1 ? "Open" : value > 0 ? "Go on" : "Start";
  };

  return (
    <Page>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <PageTitle>Today</PageTitle>
        <p className="text-muted-foreground tabular-nums">
          {points} points · {streak.current}-day streak (best {streak.best})
        </p>
      </header>

      {user.isAnonymous && (
        <GuestNote>
          Hello <strong>{user.name}</strong>! As a guest you get one of everything a day. With an account you can read and practise as much as
          you like, and choose your own name for the leaderboard.
        </GuestNote>
      )}

      <Card>
        <CardContent className="flex flex-col gap-4">
          <ul className="grid grid-cols-5 gap-1">
            {sections.map(({ id, title, href }) => {
              const Icon = sectionIcons[id];
              const isDone = share(id) === 1;
              return (
                <li key={id} data-section={id}>
                  <Link href={href} className="flex flex-col items-center gap-1 rounded-lg py-1 text-center text-xs outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-section/50">
                    <Ring share={share(id)}>{isDone ? <StarArt className="size-6" /> : <Icon aria-hidden className="size-5 text-section" />}</Ring>
                    {title}
                    <span className="sr-only">: {isDone ? "done" : `${Math.round(share(id) * 100)} percent done`}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="flex items-center gap-3 border-t pt-4">
            <BadgeArt weekday={weekday(today)} isLocked={left > 0} />
            <p>
              <span className="block text-base font-medium">
                {left ? `Today’s prize: the ${badgeName(weekday(today))} badge` : `${badgeName(weekday(today))} badge earned!`}
              </span>
              <span className="text-muted-foreground">{left ? `${count} of ${sections.length} done, ${plural(left, "section")} to go.` : "Everything done. A perfect day!"}</span>
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        {sections.map(({ id, title, href }) => {
          const Icon = sectionIcons[id];
          return (
            <Card key={id} data-section={id}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-section">
                  <Icon aria-hidden className="size-5" />
                  <h2>{title}</h2>
                </CardTitle>
                <CardDescription>{texts[id]}</CardDescription>
              </CardHeader>
              <CardFooter className="mt-auto">
                <LinkButton href={href} variant={share(id) === 1 ? "outline" : "section"}>
                  {action(id)}
                  <span className="sr-only"> {title}</span>
                </LinkButton>
              </CardFooter>
            </Card>
          );
        })}
      </div>
    </Page>
  );
}
