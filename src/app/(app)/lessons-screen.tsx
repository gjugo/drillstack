import { GuestNote } from "@/components/guest-note";
import { ContentCard } from "@/components/learning/content-card";
import { TrackChips } from "@/components/learning/track-chips";
import { Page } from "@/components/page";
import { SoonRow } from "@/components/soon-row";
import { TextLink } from "@/components/text";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { categoryNames, topicLevelNames } from "@/config/labels";
import { requireUser } from "@/lib/session";
import { getLessons, type LessonKind } from "@/services/learning";

type Lesson = Awaited<ReturnType<typeof getLessons>>["tracks"][number]["lessons"][number];

export const lessonTexts = {
  code: {
    href: "/coding",
    today: "Today’s example",
    about: "One worked example a day, such as a CRUD API or a validated form. You go through the code in small steps and see what every import is for.",
    empty: "No new example is ready for these areas.",
    all: "All examples",
    areas: "Areas",
  },
  design: {
    href: "/design",
    today: "Today’s design",
    about: "One complete solution a day, the way an experienced engineer would present it: requirements and numbers, diagrams, which services and why, and what happens when things fail.",
    empty: "No new design is ready for these clouds.",
    all: "All designs",
    areas: "Clouds",
  },
};

export const lessonMeta = (l: Pick<Lesson, "category" | "level" | "minutes"> & { trackTitle: string }) =>
  [l.trackTitle, l.category && categoryNames[l.category], topicLevelNames[l.level], l.minutes && `${l.minutes} min`].filter(Boolean).join(" · ");

export async function LessonsScreen({ kind }: { kind: LessonKind }) {
  const user = await requireUser();
  const { doneToday, next, tracks } = await getLessons(user.id, kind);
  const { href, today, about, empty, all, areas } = lessonTexts[kind];
  const card = (l: Lesson) => <ContentCard key={l.id} href={`${href}/${l.id}`} title={l.title} meta={lessonMeta(l)} status={l.doneOn ? "Done" : "New"} />;
  return (
    <Page section={kind}>
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl">{today}</h1>
          </CardTitle>
          <CardDescription className="text-base">{about}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {doneToday.map(card)}
          {doneToday.length > 0 && <p>{next ? "Done for today. Want another one?" : "Done for today."}</p>}
          {next ? card(next) : !(user.isAnonymous && doneToday.length) && <p className="text-muted-foreground">{empty}</p>}
          <h2 className="pt-2 text-sm font-semibold text-section">{areas}</h2>
          <TrackChips
            area={kind}
            label={areas}
            tracks={tracks.map(({ id, title, isChosen, lessons }) => ({
              id,
              title,
              isChosen,
              note: `${lessons.filter((l) => l.doneOn).length} of ${lessons.length} done`,
            }))}
          />
        </CardContent>
      </Card>

      {user.isAnonymous && <GuestNote>Guests open one of these a day. With an account you can open all of them.</GuestNote>}

      <Card>
        <CardHeader>
          <CardTitle>
            <h2 className="text-xl">{all}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {tracks.map(({ id, title, lessons }) => (
            <section key={id} aria-label={title}>
              <h3 className="border-b pb-2 font-semibold">{title}</h3>
              <ul className="divide-y">
                {lessons.map((l) => (
                  <li key={l.id} className="py-2">
                    <span className="flex flex-wrap items-center gap-x-3">
                      {l.isWritten && l.isOpen ? (
                        <TextLink quiet href={`${href}/${l.id}`} className="text-base font-medium">
                          {l.title}
                        </TextLink>
                      ) : (
                        <span className="text-base">{l.title}</span>
                      )}
                      <Badge variant={l.doneOn ? "outline" : l.isWritten && l.isOpen ? "section" : "secondary"}>{l.doneOn ? "Done" : l.isWritten ? (l.isOpen ? "Ready" : "With an account") : "Not written yet"}</Badge>
                    </span>
                    <span className="block text-muted-foreground">
                      {[l.category && categoryNames[l.category], topicLevelNames[l.level], l.focus].filter(Boolean).join(" · ")}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <div className="flex flex-col gap-2">
            <p className="text-muted-foreground">The morning update writes one a day.</p>
            <SoonRow features={["writeNow"]} />
          </div>
        </CardContent>
      </Card>
    </Page>
  );
}
