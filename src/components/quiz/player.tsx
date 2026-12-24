"use client";

import { Check, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { answerAction, revealAction } from "@/app/(app)/actions";
import { CodeBlock } from "@/components/code-block";
import { Bar } from "@/components/progress/bar";
import { pickPhrase, throwStars, useCelebration } from "@/components/progress/celebration";
import { ReadAloud } from "@/components/read-aloud";
import { SoonRow } from "@/components/soon-row";
import { Prose } from "@/components/text";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import type { FeatureId } from "@/config/features";
import { combos } from "@/config/phrases";
import { formatDay } from "@/domain/day";
import { useAction } from "@/lib/use-action";
import { cn } from "@/lib/utils";
import type { AnswerResult, GivenAnswer, Quiz } from "@/services/quiz";

import { ReportButton } from "./report-button";
import { Explanation } from "./solution";

/** Its questions are design questions, whatever the track is called. */
const designTrack = "design";

type Props = Extract<Quiz, { status: "question" }>;
type Answered = { shown: Props; result: AnswerResult; given: GivenAnswer; phrase: string };

/**
 * One question after the other. An answered question stays on the screen until
 * "Next", even if the server already offers the following one.
 */
export function QuizPlayer(props: Props) {
  const router = useRouter();
  const { run, isPending } = useAction();
  const { celebrate, dialog } = useCelebration(props.quiet);
  const [answered, setAnswered] = useState<Answered>();
  const [hasMovedOn, setHasMovedOn] = useState(false);
  const combo = useRef(0);
  const card = useRef<HTMLDivElement>(null);

  const isAnswered = answered && (!hasMovedOn || answered.shown.question.id === props.question.id);
  const shown = isAnswered ? answered.shown : props;
  const { question: q } = shown;

  function submit(given: GivenAnswer) {
    run(
      () => answerAction({ sessionId: props.sessionId, questionId: q.id, given }),
      (result) => {
        const kind = !result.isCorrect ? "wrong" : result.isComeback ? "comeback" : q.level === 3 ? "hard" : "right";
        setAnswered({ shown: props, result, given, phrase: props.quiet ? "" : pickPhrase(kind) });
        setHasMovedOn(false);
        combo.current = result.isCorrect ? combo.current + 1 : 0;
        celebrate(result.celebration, card.current);
        if (props.quiet || result.celebration || !result.isCorrect) return;
        const cheer = combos[combo.current];
        if (cheer) toast(cheer, { description: "Keep going" });
        throwStars(card.current, cheer ? 30 : 14, cheer ? 220 : 130);
      },
    );
  }

  function next() {
    setHasMovedOn(true);
    router.refresh();
  }

  return (
    <>
      <Card ref={card} key={q.id} data-read-area data-question={q.id}>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground" data-no-read>
            <p>
              <span className="font-semibold text-section">{q.trackTitle}</span> · {q.tag}
            </p>
            <p className="tabular-nums">
              {shown.number} of {shown.total}
            </p>
          </div>
          <Bar share={(shown.number - (isAnswered ? 0 : 1)) / shown.total} />
        </CardHeader>
        <CardContent className="flex flex-col gap-4 text-base">
          <h1 className="text-xl leading-snug font-semibold whitespace-pre-line">{q.prompt}</h1>
          <div className="-my-2 flex flex-wrap items-center gap-2" data-no-read>
            <Badge variant="outline">{["Easy", "Medium", "Hard"][q.level - 1]}</Badge>
            <ReadAloud />
          </div>
          {q.code && <CodeBlock code={q.code} />}
          {q.options ? (
            <Options options={q.options} answered={isAnswered ? answered : undefined} isPending={isPending} onChoose={(option) => submit({ option })} />
          ) : (
            <SelfJudged {...shown} answered={isAnswered ? answered : undefined} onJudge={submit} />
          )}
          {isAnswered && (
            <After {...answered} onNext={next} isMoving={hasMovedOn} />
          )}
          <ReportButton questionId={q.id} />
        </CardContent>
      </Card>
      {dialog}
    </>
  );
}

function Options({ options, answered, isPending, onChoose }: { options: string[]; answered?: Answered; isPending: boolean; onChoose: (index: number) => void }) {
  const chosen = answered && "option" in answered.given ? answered.given.option : undefined;
  const buttons = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || !/^[1-4]$/.test(e.key)) return;
      // A number in a report is not an answer.
      if (e.target instanceof Element && e.target.closest("textarea, input, [role=dialog]")) return;
      buttons.current?.querySelectorAll("button")[Number(e.key) - 1]?.click();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div ref={buttons} role="group" aria-label="Answers" className="flex flex-col gap-2">
      {options.map((option, i) => {
        const isRight = answered?.result.solution.answer === option;
        const isWrong = answered && !isRight && i === chosen;
        const Icon = isRight ? Check : X;
        return (
          <button
            key={option}
            type="button"
            disabled={Boolean(answered) || isPending}
            onClick={() => onChoose(i)}
            className={cn(
              "flex min-h-12 items-start gap-3 rounded-lg border bg-card px-3 py-3 text-left leading-snug transition-colors outline-none focus-visible:ring-3 focus-visible:ring-section/50",
              !answered && "hover:border-section hover:bg-muted/50",
              isRight && "border-success bg-success/10",
              isWrong && "border-destructive bg-destructive/10",
              answered && !isRight && !isWrong && "text-muted-foreground",
            )}
          >
            <span className="grid size-6 shrink-0 place-items-center rounded border text-sm text-muted-foreground" aria-hidden>
              {isRight || isWrong ? <Icon className={cn("size-4", isRight ? "text-success" : "text-destructive")} /> : i + 1}
            </span>
            <span className="min-w-0 break-words whitespace-pre-line" data-read>
              {option}
            </span>
            {(isRight || isWrong) && <span className="sr-only">{isRight ? "(right answer)" : "(your answer)"}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Flashcards and open prompts: look at the answer, then judge yourself. */
function SelfJudged({ question: q, sessionId, answered, onJudge }: Props & { answered?: Answered; onJudge: (given: GivenAnswer) => void }) {
  const { run, isPending } = useAction();
  const [revealed, setRevealed] = useState(q.solution);
  const [notes, setNotes] = useState("");
  const [ticked, setTicked] = useState<number[]>([]);
  const isOpen = q.type === "open";

  if (!revealed)
    return (
      <>
        {isOpen && (
          <>
            <p className="text-muted-foreground">Sketch your answer first, out loud or in notes. Notes are not saved.</p>
            <Textarea aria-label="Your notes" placeholder="Components, data flow, trade-offs…" value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-28" />
          </>
        )}
        <Button variant="section" size="lg" disabled={isPending} onClick={() => run(() => revealAction({ sessionId, questionId: q.id }), setRevealed)}>
          {isOpen ? "Show model answer" : "Show answer"}
        </Button>
      </>
    );

  return (
    <>
      {notes && <Prose className="rounded-lg border bg-muted/50 p-3 text-muted-foreground">{notes}</Prose>}
      <Prose className="rounded-lg border-l-4 border-section bg-section/10 p-3">{revealed.answer}</Prose>
      {revealed.rubric && (
        <fieldset className="flex flex-col" disabled={Boolean(answered)}>
          <legend className="pb-1 text-sm text-muted-foreground">
            {answered ? `You covered ${ticked.length} of ${revealed.rubric.length} points.` : "Tick what your answer covered."}
          </legend>
          {revealed.rubric.map((point, i) => (
            <label key={i} className="flex min-h-11 items-start gap-3 py-2.5 leading-snug">
              <Checkbox
                checked={ticked.includes(i)}
                disabled={Boolean(answered)}
                onCheckedChange={(on) => setTicked((all) => (on ? [...all, i] : all.filter((x) => x !== i)))}
              />
              <span data-read>{point}</span>
            </label>
          ))}
        </fieldset>
      )}
      {!answered &&
        (isOpen ? (
          <Button variant="section" size="lg" onClick={() => onJudge({ ticked })}>
            Score my answer
          </Button>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Button variant="section" size="lg" onClick={() => onJudge({ knewIt: true })}>
              Knew it
            </Button>
            <Button variant="outline" size="lg" onClick={() => onJudge({ knewIt: false })}>
              Missed it
            </Button>
          </div>
        ))}
    </>
  );
}

function verdict({ shown, result }: Answered) {
  if (shown.question.type === "open") return result.isCorrect ? "Solid answer" : "Worth another pass";
  return result.isCorrect ? "Correct" : "Not quite";
}

function After({ onNext, isMoving, ...answered }: Answered & { onNext: () => void; isMoving: boolean }) {
  const { shown, result, phrase } = answered;
  const { question: q } = shown;
  const next = useRef<HTMLButtonElement>(null);
  useEffect(() => next.current?.focus({ preventScroll: true }), []);
  const isDesign = q.type === "open" || q.trackId === designTrack;
  const later: FeatureId[] = [...(isDesign ? (["simplify"] as const) : []), "walkthrough", "ask"];
  return (
    <>
      <div role="status">
        <p className={cn("text-lg font-semibold", result.isCorrect ? "text-success" : "text-destructive")}>
          {verdict(answered)}
          {result.points > 0 && ` +${result.points} points`}
          {result.bonus > 0 && `, +${result.bonus} for the finished review`}
        </p>
        {phrase && (
          <p className="text-muted-foreground" data-no-read>
            {phrase}
          </p>
        )}
        {result.returnsOn && (
          <p className="text-muted-foreground">Comes back on {formatDay(result.returnsOn, { weekday: "long", day: "numeric", month: "long" })}.</p>
        )}
      </div>
      <Explanation solution={result.solution} />
      <Button ref={next} variant="section" size="lg" onClick={onNext} disabled={isMoving}>
        {result.isLast ? "Finish" : "Next question"}
      </Button>
      <SoonRow features={later} />
    </>
  );
}
