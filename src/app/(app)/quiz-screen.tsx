import { TrackChips } from "@/components/learning/track-chips";
import { QuizOptions } from "@/components/quiz/options-panel";
import { QuizPlayer } from "@/components/quiz/player";
import { StartButton } from "@/components/quiz/start-button";
import { LinkButton } from "@/components/link-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/session";
import { getChosenTracks } from "@/services/choices";
import { getQuiz, type Quiz, type QuizKind } from "@/services/quiz";

const texts = {
  daily: {
    title: "Daily review",
    about: "from the tutorials you’ve read. Missed ones come back the next day, right ones after a week, three weeks and two months.",
    start: "Start today’s review",
  },
  mix: {
    title: "Mixed practice",
    about: "on everything, including topics you haven’t read about, and one open design prompt. It earns points but isn’t part of the daily review.",
    start: "Start mixed practice",
  },
};

export async function QuizScreen({ kind }: { kind: QuizKind }) {
  const user = await requireUser();
  const quiz = await getQuiz(user.id, kind);
  if (quiz.status === "question") return <QuizPlayer {...quiz} />;
  const tracks = kind === "mix" ? <TrackChips area="quiz" tracks={await getChosenTracks(user.id, "quiz")} /> : null;
  return quiz.status === "ready" ? <Ready kind={kind} quiz={quiz} tracks={tracks} /> : <Finished kind={kind} quiz={quiz} tracks={tracks} />;
}

type Props<S extends Quiz["status"]> = { kind: QuizKind; quiz: Extract<Quiz, { status: S }>; tracks: React.ReactNode };

function Ready({ kind, quiz: { available, hasRead, settings }, tracks }: Props<"ready">) {
  const { title, about, start } = texts[kind];
  if (kind === "daily" && !hasRead)
    return (
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl">{title}</h1>
          </CardTitle>
          <CardDescription className="text-base">
            Your daily quiz repeats what your tutorials taught you. Read one and mark it as read to get your first questions. Until
            then, finishing Mixed practice keeps your streak.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <LinkButton href="/tutorials" variant="section" size="lg">
            Go to the tutorials
          </LinkButton>
          <LinkButton href="/mix" variant="outline" size="lg">
            Mixed practice
          </LinkButton>
        </CardContent>
      </Card>
    );
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1 className="text-xl">{title}</h1>
        </CardTitle>
        <CardDescription className="text-base">
          {available ? `${available} question${available === 1 ? "" : "s"} ${about}` : "Nothing needs repeating today. Read another tutorial to get new questions."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {tracks}
        <QuizOptions level={settings.level} mode={settings.mode} />
        <StartButton kind={kind} disabled={!available}>
          {start}
        </StartButton>
      </CardContent>
    </Card>
  );
}

function Finished({ kind, quiz: { right, total, pointsToday, streak, missed, more, settings }, tracks }: Props<"finished">) {
  const figures = [
    { value: pointsToday, label: "points today" },
    { value: streak, label: "day streak" },
    { value: missed, label: "coming back tomorrow" },
  ];
  return (
    <Card>
      <CardHeader>
        <CardDescription className="text-base">{texts[kind].title} finished.</CardDescription>
        <CardTitle>
          <h1 className="text-3xl font-semibold tabular-nums">
            {right} of {total} right
          </h1>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <dl className="grid grid-cols-3 gap-3">
          {figures.map(({ value, label }) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {more > 0 ? (
          <>
            {tracks}
            <QuizOptions level={settings.level} mode={settings.mode} />
          </>
        ) : (
          <p className="text-muted-foreground">There is nothing more to repeat for now.</p>
        )}
        <div className="flex flex-wrap gap-3">
          {more > 0 && (
            <StartButton kind={kind} more>
              {more} more question{more === 1 ? "" : "s"}
            </StartButton>
          )}
          {kind === "daily" && (
            <LinkButton href="/mix" variant="outline" size="lg">
              Mixed practice
            </LinkButton>
          )}
          <LinkButton href="/home" variant="outline" size="lg">
            Back to the overview
          </LinkButton>
        </div>
      </CardContent>
    </Card>
  );
}
