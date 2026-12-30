import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Fold } from "@/components/fold";
import { GuestNote } from "@/components/guest-note";
import { ActionBar, BandTitle, SectionPage } from "@/components/page";
import { PracticePlayer } from "@/components/practice/player";
import { PracticeReport } from "@/components/practice/report";
import { StartPractice } from "@/components/practice/start-practice";
import { Prose } from "@/components/text";
import { phaseNames, questionLevelNames } from "@/config/labels";
import { minutesOf, phaseMinutes } from "@/domain/practice";
import { requireUser } from "@/lib/session";
import { getPractice, type PracticePage as PracticeData } from "@/services/practice";

export const metadata: Metadata = { title: "Design practice" };

const back = { href: "/design", label: "Design" };

/** `loading.tsx` next to it is the boundary for what belongs to the user. */
export default async function PracticePage({ params }: PageProps<"/design/practice/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const practice = await getPractice(user.id, decodeURIComponent(id));
  if (!practice) notFound();
  if (practice.status === "phase") return <PracticePlayer {...practice} />;
  const limit = !practice.canStart && user.isAnonymous && <GuestNote>Guests can start one practice a day. With an account you can start as many as you like.</GuestNote>;
  if (practice.status === "finished")
    return (
      <PracticeReport
        {...practice}
        again={
          practice.canStart ? (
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

function Ready({ phases, canStart, children, ...about }: Props<"ready"> & { children: React.ReactNode }) {
  return (
    <SectionPage section="design" back={back} band={<About {...about} />}>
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
      {canStart && (
        <ActionBar>
          <StartPractice questionId={about.question.id} className="flex-1">
            Start
          </StartPractice>
        </ActionBar>
      )}
    </SectionPage>
  );
}

/** The question was corrected while somebody was working on it. */
function Outdated({ notes, canStart, ...about }: Props<"outdated">) {
  return (
    <SectionPage section="design" back={back} band={<About {...about} />}>
      <p className="max-w-prose text-lg">
        This question was corrected since you started, so your practice can’t go on.{" "}
        {canStart ? "You can start again with the new version. That deletes your old notes." : "The new version isn’t ready to practise yet."}
      </p>
      {notes.length > 0 && (
        <div className="flex flex-col pb-6 [&>details+details]:border-t-0">
          {notes.map(({ id, notes }) => (
            <Fold key={id} title={`Your notes: ${phaseNames[id]}`}>
              <Prose className="max-w-prose break-words">{notes}</Prose>
            </Fold>
          ))}
        </div>
      )}
      {canStart && (
        <ActionBar>
          <StartPractice questionId={about.question.id} className="flex-1">
            Start again
          </StartPractice>
        </ActionBar>
      )}
    </SectionPage>
  );
}
