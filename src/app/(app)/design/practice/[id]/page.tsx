import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Fold, Folds } from "@/components/fold";
import { GuestNote } from "@/components/guest-note";
import { ActionBar, BandTitle, SectionPage } from "@/components/page";
import { toDesigns } from "@/components/practice/back";
import { PracticePlayer } from "@/components/practice/player";
import { PracticeReport } from "@/components/practice/report";
import { StartPractice } from "@/components/practice/start-practice";
import { Prose } from "@/components/text";
import { phaseNames, questionLevelNames } from "@/config/labels";
import { minutesOf, phaseMinutes } from "@/domain/practice";
import { requireUser } from "@/lib/session";
import { getPractice, guestLimit, type PracticePage as PracticeData } from "@/services/practice";

export const metadata: Metadata = { title: "Design practice" };

/** `loading.tsx` next to it is the boundary for what belongs to the user. */
export default async function PracticePage({ params }: PageProps<"/design/practice/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const practice = await getPractice(user.id, decodeURIComponent(id));
  if (!practice) notFound();
  if (practice.status === "phase") return <PracticePlayer {...practice} />;
  const limit = practice.start === "guestLimit" && <GuestNote>{guestLimit}</GuestNote>;
  if (practice.status === "finished")
    return (
      <PracticeReport
        {...practice}
        again={
          practice.start === "yes" ? (
            <StartPractice questionId={practice.question.id} variant="outline">
              Practise again
            </StartPractice>
          ) : (
            limit
          )
        }
      />
    );
  return practice.status === "ready" ? <Ready {...practice}>{limit}</Ready> : <Outdated {...practice} />;
}

type Props<S extends PracticeData["status"]> = Extract<PracticeData, { status: S }>;

const About = ({ title, question: { tag, level } }: Pick<PracticeData, "title" | "question">) => (
  <>
    <BandTitle>{title}</BandTitle>
    <p className="font-medium">
      {tag} · {questionLevelNames[level]}
    </p>
  </>
);

function Ready({ phases, start, children, ...about }: Props<"ready"> & { children: React.ReactNode }) {
  return (
    <SectionPage section="design" back={toDesigns} band={<About {...about} />}>
      <Prose className="max-w-prose text-lg">{about.question.prompt}</Prose>
      <ol className="divide-y border-y-2 border-foreground">
        {phases.map((id) => (
          <li key={id} className="flex min-h-12 items-center justify-between gap-3 py-2">
            <span className="font-bold">{phaseNames[id]}</span>
            <span className="text-muted-foreground tabular-nums">{phaseMinutes[id]} min</span>
          </li>
        ))}
      </ol>
      <div className="flex max-w-prose flex-col gap-2 pb-6">
        <p>In each phase you write or say your answer first. Then you compare it with a reference answer and tick what you had.</p>
        <p className="text-muted-foreground">The times are a guide of {minutesOf(phases)} minutes in all; nothing stops you. It earns no points and isn’t part of your day.</p>
      </div>
      {children}
      {start === "yes" && (
        <ActionBar>
          <StartPractice questionId={about.question.id} className="flex-1">
            Start
          </StartPractice>
        </ActionBar>
      )}
    </SectionPage>
  );
}

/** The question was corrected or withdrawn while somebody was working on it. */
function Outdated({ notes, start, ...about }: Props<"outdated">) {
  return (
    <SectionPage section="design" back={toDesigns} band={<About {...about} />}>
      <p className="max-w-prose text-lg">
        This question was changed or withdrawn since you started, so your practice can’t go on.{" "}
        {start === "yes" ? "You can start again with the new version. That deletes your old notes." : "At the moment there is no version to practise."}
      </p>
      {notes.length > 0 && (
        <Folds className="pb-6">
          {notes.map(({ id, notes }) => (
            <Fold key={id} title={`Your notes: ${phaseNames[id]}`}>
              <Prose className="max-w-prose break-words">{notes}</Prose>
            </Fold>
          ))}
        </Folds>
      )}
      {start === "yes" && (
        <ActionBar>
          <StartPractice questionId={about.question.id} className="flex-1">
            Start again
          </StartPractice>
        </ActionBar>
      )}
    </SectionPage>
  );
}
