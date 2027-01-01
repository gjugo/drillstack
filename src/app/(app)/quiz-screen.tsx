import { connection } from "next/server";

import { Fold, Folds } from "@/components/fold";
import { GuestNote } from "@/components/guest-note";
import { NextPart } from "@/components/learning/next-part";
import { TrackChips } from "@/components/learning/track-chips";
import { LinkButton } from "@/components/link-button";
import { BandTitle, Heading, SectionPage } from "@/components/page";
import { Figures } from "@/components/progress/figures";
import { QuizOptions } from "@/components/quiz/options-panel";
import { QuizPlayer } from "@/components/quiz/player";
import { Misses } from "@/components/quiz/misses";
import { ScoreCells } from "@/components/quiz/score-cells";
import { StartButton } from "@/components/quiz/start-button";
import { levelNames, modeNames } from "@/config/labels";
import { plural } from "@/lib/plural";
import { requireUser } from "@/lib/session";
import { getChosenTracks } from "@/services/choices";
import type { Quiz, QuizKind } from "@/services/quiz";
import { openQuiz } from "@/services/today";

const texts = {
  daily: {
    section: "review",
    title: "Daily review",
    about: "from the tutorials you’ve read. Missed ones come back the next day, right ones after longer and longer breaks.",
    start: "Start today’s review",
  },
  mix: {
    section: "mix",
    title: "Mixed practice",
    about: "on everything, including topics you haven’t read about, with one open design prompt. It earns points but isn’t part of the daily review.",
    start: "Start mixed practice",
  },
} as const;

type Tracks = Awaited<ReturnType<typeof getChosenTracks>>;

export async function QuizScreen({ kind }: { kind: QuizKind }) {
  const user = await requireUser();
  // Links load this page ahead. That stops here, or a question would count as shown before the user has opened it.
  await connection();
  const quiz = await openQuiz(user.id, kind);
  if (quiz.status === "question") return <QuizPlayer {...quiz} section={texts[kind].section} canReport={!user.isAnonymous} />;
  const tracks = kind === "mix" ? await getChosenTracks(user.id, "quiz") : null;
  return quiz.status === "ready" ? (
    <Ready kind={kind} quiz={quiz} tracks={tracks} />
  ) : (
    <Finished kind={kind} quiz={quiz} tracks={tracks} next={<NextPart userId={user.id} />} />
  );
}

type Props<S extends Quiz["status"]> = { kind: QuizKind; quiz: Extract<Quiz, { status: S }>; tracks: Tracks | null };

function Ready({ kind, quiz: { available, hasRead, canReview, settings }, tracks }: Props<"ready">) {
  const { section, title, about, start } = texts[kind];
  if (kind === "daily" && !canReview)
    return (
      <SectionPage
        section={section}
        hasLetter
        band={
          <Intro
            title={title}
            text={
              hasRead
                ? "What you have read has no questions yet. They join your review as soon as they are written. Another tutorial may have some already."
                : "Your daily quiz repeats what your tutorials taught you. Read one and mark it as read to get your first questions."
            }
          >
            <LinkButton href="/tutorials" variant="paper" size="lg">
              Go to the tutorials
            </LinkButton>
          </Intro>
        }
      >
        <p>Until then, finishing Mixed practice keeps your streak.</p>
        <LinkButton href="/mix" variant="outline" size="lg" className="self-start">
          Mixed practice
        </LinkButton>
      </SectionPage>
    );
  return (
    <SectionPage
      section={section}
      hasLetter
      band={
        <Intro
          title={title}
          text={available ? `${plural(available, "question")} ${about}` : "Nothing needs repeating today. Read another tutorial to get new questions."}
        >
          <StartButton kind={kind} variant="paper" disabled={!available}>
            {start}
          </StartButton>
        </Intro>
      }
    >
      <Choices settings={settings} tracks={tracks} isOpen={!available} />
    </SectionPage>
  );
}

const Intro = ({ title, text, children }: { title: string; text: string; children: React.ReactNode }) => (
  <div className="flex flex-col gap-4 pb-4">
    <BandTitle className="text-4xl">{title}</BandTitle>
    <p className="text-lg leading-snug text-pretty">{text}</p>
    {children}
  </div>
);

/** What the next set is made of. It stays as it is for most days, so it is folded away. */
function Choices({ settings: { level, mode }, tracks, isOpen }: Pick<Props<"ready">["quiz"], "settings"> & { tracks: Tracks | null; isOpen?: boolean }) {
  return (
    <Folds>
      <Fold title={`${levelNames[level].label} · ${modeNames[mode]}`}>
        <QuizOptions level={level} mode={mode} />
      </Fold>
      {tracks && <AreaFold tracks={tracks} isOpen={isOpen} />}
    </Folds>
  );
}

const AreaFold = ({ tracks, isOpen }: { tracks: Tracks; isOpen?: boolean }) => (
  <Fold title={`Areas: ${tracks.filter((t) => t.isChosen).length} of ${tracks.length}`} open={isOpen}>
    <TrackChips area="quiz" tracks={tracks} />
  </Fold>
);

function Finished({ kind, quiz: { right, total, pointsToday, streak, comingBack, misses, more, isLimited, settings }, tracks, next }: Props<"finished"> & { next: React.ReactNode }) {
  const figures = [
    { value: pointsToday, label: "points today" },
    { value: streak, label: "day streak" },
    { value: comingBack, label: "coming back tomorrow" },
  ];
  return (
    <SectionPage
      section={texts[kind].section}
      hasLetter
      band={
        <div className="flex flex-col gap-2 pb-4">
          <p className="text-lg font-medium">{texts[kind].title} finished.</p>
          <BandTitle className="text-5xl tabular-nums">
            {right} of {total} right
          </BandTitle>
          <ScoreCells section={texts[kind].section} right={right} total={total} />
        </div>
      }
    >
      <Figures items={figures} />
      <div className="flex flex-col gap-3">
        <Heading size="sm">Go on with</Heading>
        <div className="flex">{next}</div>
        {more > 0 && (
          <StartButton kind={kind} variant="outline" more>
            {plural(more, "more question")}
          </StartButton>
        )}
      </div>
      <Misses items={misses} />
      {more > 0 ? (
        <Choices settings={settings} tracks={tracks} />
      ) : (
        <>
          <p>{isLimited ? "That was your set for today." : "There is nothing more to repeat for now."}</p>
          {/* Another area may still have questions. */}
          {tracks && <AreaFold tracks={tracks} isOpen />}
        </>
      )}
      {isLimited && <GuestNote>With an account you can go on with more questions.</GuestNote>}
    </SectionPage>
  );
}
