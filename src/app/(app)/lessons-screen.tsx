import { GuestNote } from "@/components/guest-note";
import { ItemRow } from "@/components/learning/item-row";
import { Areas, LibraryPage, MoreToCome } from "@/components/learning/library";
import { PracticeList } from "@/components/practice/practice-list";
import { SoonRow } from "@/components/soon-row";
import { categoryNames, topicLevelNames } from "@/config/labels";
import { requireUser } from "@/lib/session";
import { getPractices } from "@/services/practice";
import { getLessons, type LessonKind } from "@/services/learning";

type Lesson = Awaited<ReturnType<typeof getLessons>>["tracks"][number]["lessons"][number];

export const lessonTexts = {
  code: {
    href: "/coding",
    word: "example",
    about: "Areas that are switched on take turns as today’s example.",
    empty: "No example is ready for the areas you’ve chosen.",
    all: "All examples",
    intro: "About this example",
  },
  design: {
    href: "/design",
    word: "design",
    about: "Clouds that are switched on take turns as today’s design.",
    empty: "No design is ready for the clouds you’ve chosen.",
    all: "All designs",
    intro: "The task",
  },
};

export const lessonMeta = (l: Pick<Lesson, "category" | "level" | "minutes"> & { trackTitle: string }) =>
  [l.trackTitle, l.category && categoryNames[l.category], topicLevelNames[l.level], l.minutes && `${l.minutes} min`].filter(Boolean).join(" · ");

export async function LessonsScreen({ kind, searchParams }: { kind: LessonKind; searchParams: Promise<{ track?: string | string[] }> }) {
  const user = await requireUser();
  const [{ doneToday, next, isUsedUp, tracks }, practices] = await Promise.all([getLessons(user.id, kind), kind === "design" ? getPractices(user.id) : []]);
  const { href, word, about, empty, all } = lessonTexts[kind];
  const { track } = await searchParams;
  const open = tracks.find((t) => t.id === track);
  const written = open?.lessons.filter((l) => l.isWritten) ?? [];
  return (
    <LibraryPage kind={kind} word={word} next={next && { ...next, meta: lessonMeta(next) }} doneToday={doneToday} isUsedUp={isUsedUp} empty={empty}>
      <Areas
        area={kind}
        title={all}
        about={about}
        open={open?.id}
        tracks={tracks.map(({ id, title, isChosen, lessons }) => ({
          id,
          title,
          isChosen,
          note: `${lessons.filter((l) => l.doneOn).length} of ${lessons.length} done`,
        }))}
      >
        {open && (
          <>
            <ul className="divide-y">
              {written.map((l) => (
                <li key={l.id}>
                  <ItemRow
                    href={`${href}/${l.id}`}
                    title={l.title}
                    meta={[l.category && categoryNames[l.category], topicLevelNames[l.level], l.focus].filter(Boolean).join(" · ")}
                    isDone={Boolean(l.doneOn)}
                    isOpen={l.isOpen}
                  />
                </li>
              ))}
            </ul>
            <MoreToCome count={open.lessons.length - written.length} word={word} />
          </>
        )}
      </Areas>
      {user.isAnonymous && <GuestNote>Guests open one of these a day. With an account you can open all of them.</GuestNote>}
      <PracticeList items={practices} />
      <SoonRow features={["writeNow"]} />
    </LibraryPage>
  );
}
