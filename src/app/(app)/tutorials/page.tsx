import type { Metadata } from "next";
import Link from "next/link";

import { GuestNote } from "@/components/guest-note";
import { ContentCard } from "@/components/learning/content-card";
import { LevelSwitch, TopicControls } from "@/components/learning/topic-controls";
import { TrackChips } from "@/components/learning/track-chips";
import { Page } from "@/components/page";
import { SoonRow } from "@/components/soon-row";
import { TextLink } from "@/components/text";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { topicLevelNames } from "@/config/labels";
import { maxTutorialParts, topicLevels } from "@/content/common";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { getTutorials, type TopicItem } from "@/services/learning";

export const metadata: Metadata = { title: "Tutorials" };

const isRead = (topic: TopicItem) => Boolean(topic.parts.find((p) => p.part === 1)?.doneOn);

export default async function TutorialsPage({ searchParams }: PageProps<"/tutorials">) {
  const user = await requireUser();
  const { tracks, doneToday, next } = await getTutorials(user.id);
  const { track: wanted } = await searchParams;
  const shown = tracks.find((t) => t.id === wanted) ?? tracks.find((t) => t.isChosen) ?? tracks[0];

  return (
    <Page section="tutorial">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl">Today’s tutorial</h1>
          </CardTitle>
          <CardDescription className="text-base">
            One short read a day, from introduction to advanced. The areas take turns; priority topics come first and get extra parts.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {doneToday.map((t) => (
            <ContentCard key={t.id} href={`/tutorials/${t.id}`} title={t.title} meta={meta(t)} status="Read" />
          ))}
          {doneToday.length > 0 && <p>{next ? "Done for today. Want another one?" : "Done for today."}</p>}
          {next ? (
            <ContentCard href={`/tutorials/${next.id}`} title={next.title} meta={meta(next)} status="New" />
          ) : (
            !(user.isAnonymous && doneToday.length) && <p className="text-muted-foreground">No new tutorial is ready for the topics you’ve checked.</p>
          )}
          <h2 className="pt-2 text-sm font-semibold text-section">Areas</h2>
          <TrackChips
            area="tutorial"
            tracks={tracks.map(({ id, title, isChosen, topics }) => {
              const active = topics.filter((t) => t.state !== "off");
              return { id, title, isChosen, note: `${active.filter(isRead).length} of ${active.length} read` };
            })}
          />
        </CardContent>
      </Card>

      {user.isAnonymous && <GuestNote>Guests open one tutorial a day. With an account you can open all of them.</GuestNote>}

      {shown && (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2 className="text-xl">Topics and priorities</h2>
            </CardTitle>
            <CardDescription className="text-base">
              Uncheck topics you don’t want as tutorials. A star makes a topic a priority: it comes first, gets up to {maxTutorialParts - 1} extra
              parts, and its questions are preferred.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <nav aria-label="Area" className="flex flex-wrap gap-x-4">
              {tracks.map((t) => (
                <Link
                  key={t.id}
                  href={`/tutorials?track=${t.id}`}
                  scroll={false}
                  aria-current={t.id === shown.id ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center border-b-2 border-transparent",
                    t.id === shown.id ? "border-section font-medium text-section" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t.title}
                </Link>
              ))}
            </nav>
            <Topics key={shown.id} topics={shown.topics} />
            <div className="flex flex-col gap-2">
              <p className="text-muted-foreground">Topics without a tutorial are written by the morning update.</p>
              <SoonRow features={["writeNow"]} />
            </div>
          </CardContent>
        </Card>
      )}
    </Page>
  );
}

const meta = (t: { trackTitle: string; part: number; minutes: number }) =>
  `${t.trackTitle}${t.part > 1 ? ` · part ${t.part}` : ""} · ${t.minutes} min read`;

function Topics({ topics }: { topics: TopicItem[] }) {
  return topicLevels.map((level) => {
    const group = topics.filter((t) => t.level === level);
    if (!group.length) return null;
    return (
      <section key={level} aria-label={topicLevelNames[level]}>
        <header className="flex items-center justify-between border-b">
          <h3 className="font-semibold">{topicLevelNames[level]}</h3>
          <LevelSwitch topics={group} />
        </header>
        <ul className="divide-y">
          {group.map((topic) => (
            <li key={topic.id}>
              <TopicControls topicId={topic.id} title={topic.title} state={topic.state}>
                <Topic topic={topic} />
              </TopicControls>
            </li>
          ))}
        </ul>
      </section>
    );
  });
}

function Topic({ topic: { title, focus, parts } }: { topic: TopicItem }) {
  const [first, ...extra] = parts;
  return (
    <>
      <span className="flex flex-wrap items-center gap-x-3">
        {first?.isOpen ? (
          <TextLink quiet href={`/tutorials/${first.id}`} className="text-base font-medium">
            {title}
          </TextLink>
        ) : (
          <span className="inline-flex min-h-11 items-center text-base">{title}</span>
        )}
        {first ? <Badge variant={first.doneOn ? "outline" : first.isOpen ? "section" : "secondary"}>{first.doneOn ? "Read" : first.isOpen ? "Ready" : "With an account"}</Badge> : <Badge variant="secondary">Not written yet</Badge>}
      </span>
      {focus && <span className="block text-muted-foreground">{focus}</span>}
      {extra.filter((p) => p.isOpen).map((p) => (
        <TextLink quiet key={p.id} href={`/tutorials/${p.id}`} className="mr-4">
          Part {p.part}: {p.title}
          {p.doneOn && " (read)"}
        </TextLink>
      ))}
    </>
  );
}
