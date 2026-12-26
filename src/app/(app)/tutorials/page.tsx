import type { Metadata } from "next";

import { Fold } from "@/components/fold";
import { GuestNote } from "@/components/guest-note";
import { ItemRow } from "@/components/learning/item-row";
import { Areas, LibraryPage, MoreToCome } from "@/components/learning/library";
import { LevelSwitch, TopicControls } from "@/components/learning/topic-controls";
import { SoonRow } from "@/components/soon-row";
import { topicLevelNames } from "@/config/labels";
import { maxTutorialParts, topicLevels } from "@/content/common";
import { requireUser } from "@/lib/session";
import { getTutorials, type TopicItem } from "@/services/learning";

export const metadata: Metadata = { title: "Tutorials" };

const tutorialMeta = (t: { trackTitle: string; part: number; minutes: number }) =>
  [t.trackTitle, t.part > 1 && `part ${t.part}`, `${t.minutes} min read`].filter(Boolean).join(" · ");

const isRead = (topic: TopicItem) => Boolean(topic.parts.find((p) => p.part === 1)?.doneOn);

export default async function TutorialsPage({ searchParams }: PageProps<"/tutorials">) {
  const user = await requireUser();
  const { tracks, doneToday, next, isUsedUp } = await getTutorials(user.id);
  const { track } = await searchParams;
  const open = tracks.find((t) => t.id === track);

  return (
    <LibraryPage
      kind="tutorial"
      word="tutorial"
      next={next && { ...next, meta: tutorialMeta(next) }}
      doneToday={doneToday}
      isUsedUp={isUsedUp}
      empty="No tutorial is ready for the topics you’ve chosen."
    >
      <Areas
        area="tutorial"
        title="All tutorials"
        about="Areas that are switched on take turns as today’s tutorial."
        open={open?.id}
        tracks={tracks.map(({ id, title, isChosen, topics }) => {
          const active = topics.filter((t) => t.state !== "off");
          return { id, title, isChosen, note: `${active.filter(isRead).length} of ${active.length} read` };
        })}
      >
        {open && <Topics key={open.id} topics={open.topics} />}
      </Areas>
      {user.isAnonymous && <GuestNote>Guests open one tutorial a day. With an account you can open all of them.</GuestNote>}
      <SoonRow features={["writeNow"]} />
    </LibraryPage>
  );
}

/** What can be read, and in a fold the choice of topics, which also counts for those not written yet. */
function Topics({ topics }: { topics: TopicItem[] }) {
  const written = topics.filter((t) => t.parts.length);
  return (
    <>
      <ul className="divide-y">
        {written.flatMap(({ title, focus, parts }) =>
          parts
            // A guest sees the title of each topic, but not every part of it.
            .filter((p) => p.part === 1 || p.isOpen)
            .map((p) => (
              <li key={p.id}>
                <ItemRow
                  href={`/tutorials/${p.id}`}
                  title={p.part === 1 ? title : `Part ${p.part}: ${p.title}`}
                  meta={p.part === 1 ? focus : undefined}
                  isDone={Boolean(p.doneOn)}
                  isOpen={p.isOpen}
                />
              </li>
            )),
        )}
      </ul>
      <MoreToCome count={topics.length - written.length} word="topic" />
      <Fold title="Choose topics">
        <p className="text-muted-foreground">
          Uncheck what you don’t want as a tutorial. A star puts a topic first and gives it up to {maxTutorialParts - 1} extra parts.
        </p>
        {topicLevels.map((level) => {
          const group = topics.filter((t) => t.level === level);
          if (!group.length) return null;
          return (
            <section key={level} aria-label={topicLevelNames[level]}>
              <header className="flex items-center justify-between border-b">
                <h3 className="font-extrabold">{topicLevelNames[level]}</h3>
                <LevelSwitch topics={group} />
              </header>
              <ul className="divide-y">
                {group.map(({ id, title, state }) => (
                  <li key={id}>
                    <TopicControls topicId={id} title={title} state={state} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </Fold>
    </>
  );
}
