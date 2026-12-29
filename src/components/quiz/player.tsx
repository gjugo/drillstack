"use client";

import { ArrowDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";

import { answerAction, revealAction } from "@/app/(app)/actions";
import { AskQuestion } from "@/components/ask-question";
import { CodeBlock } from "@/components/code-block";
import { ActionBar, BandTitle, SectionPage } from "@/components/page";
import { pickPhrase, throwStars, useCelebration } from "@/components/progress/celebration";
import { StepsBar } from "@/components/progress/steps-bar";
import { ReadAloud } from "@/components/read-aloud";
import { Prose } from "@/components/text";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { questionLevelNames } from "@/config/labels";
import type { SectionId } from "@/config/sections";
import { combos } from "@/config/phrases";
import { questionMaterial } from "@/domain/ask-prompt";
import { formatDay } from "@/domain/day";
import { focusTitle } from "@/lib/focus-title";
import { scrollDown } from "@/lib/motion";
import { useAction } from "@/lib/use-action";
import { usePageKeys } from "@/lib/use-page-keys";
import { useReadToEnd } from "@/lib/use-read-to-end";
import { cn } from "@/lib/utils";
import type { GivenAnswer, Quiz } from "@/services/quiz";
import type { AnswerResult } from "@/services/today";

import { AnswerOption } from "./answer-option";
import { ReportButton } from "./report-button";
import { Explanation, ModelAnswer } from "./solution";

type Props = Extract<Quiz, { status: "question" }> & { section: SectionId; canReport: boolean };
type Answered = { shown: Props; result: AnswerResult; given: GivenAnswer; /** Of an open prompt; they stay in the browser. */ notes?: string; phrase: string };

/**
 * One question after the other. An answered question stays on the screen until
 * "Next", even if the server already offers the following one.
 */
export function QuizPlayer(props: Props) {
  const router = useRouter();
  const { run, isPending } = useAction();
  const { celebrate, dialog } = useCelebration(props.quiet);
  const [answered, setAnswered] = useState<Answered>();
  const [sent, setSent] = useState<GivenAnswer>();
  const [hasMovedOn, setHasMovedOn] = useState(false);
  const combo = useRef(0);
  const rightOption = useRef<HTMLButtonElement>(null);

  const isAnswered = answered && (!hasMovedOn || answered.shown.question.id === props.question.id);
  const shown = isAnswered ? answered.shown : props;
  const { question: q } = shown;
  const given = isAnswered ? answered.given : isPending ? sent : undefined;

  // The next question starts at the top, wherever the last one was left.
  const lastId = useRef(q.id);
  useEffect(() => {
    if (lastId.current !== q.id) focusTitle();
    lastId.current = q.id;
  }, [q.id]);

  // After the last one the result takes the place of the player, and the button with the focus is gone.
  const isFinishing = useRef(false);
  useEffect(
    () => () => {
      if (isFinishing.current) focusTitle();
    },
    [],
  );

  /** `from` is what was tapped; the stars come from there. */
  function submit(given: GivenAnswer, from: Element, notes?: string) {
    setSent(given);
    run(
      () => answerAction({ sessionId: props.sessionId, questionId: q.id, given }),
      (result) => {
        const kind = !result.isCorrect ? "wrong" : result.isComeback ? "comeback" : q.level === 3 ? "hard" : "right";
        setAnswered({ shown: props, result, given, notes, phrase: props.quiet ? "" : pickPhrase(kind) });
        setHasMovedOn(false);
        combo.current = result.isCorrect ? combo.current + 1 : 0;
        celebrate(result.celebration, from);
        if (props.quiet || result.celebration || !result.isCorrect) return;
        const cheer = combos[combo.current];
        if (cheer) toast(cheer, { description: "Keep going" });
        // An ordinary right answer has its colour and its points; stars at every one would mean nothing.
        if (cheer) throwStars(from, 30, 220);
        else if (kind !== "right") throwStars(from, 14, 130);
      },
    );
  }

  function next() {
    setHasMovedOn(true);
    isFinishing.current = Boolean(answered?.result.isLast);
    router.refresh();
  }

  return (
    <>
      {/* It is there before its text, or screen readers would miss the first one. */}
      <p role="status" className="sr-only">
        {isAnswered && [verdict(answered), answered.result.points > 0 && `${answered.result.points} points`].filter(Boolean).join(", ")}
      </p>
      <SectionPage
        key={q.id}
        section={props.section}
        data-read-area
        data-question={q.id}
        corner={
          <p className="tabular-nums">
            {shown.number} of {shown.total}
          </p>
        }
        band={
          <>
            <StepsBar done={shown.number - (isAnswered ? 0 : 1)} total={shown.total} />
            <p className="leading-snug font-medium" data-no-read>
              {q.trackTitle} · {q.tag} · {questionLevelNames[q.level]}
            </p>
            <BandTitle className="text-2xl leading-tight tracking-[-0.02em] text-pretty whitespace-pre-line lg:text-3xl">{q.prompt}</BandTitle>
          </>
        }
      >
        {q.code && <CodeBlock code={q.code} />}
        {q.options ? (
          <Options rightOption={rightOption} options={q.options} answered={isAnswered ? answered : undefined} given={given} onChoose={(option, from) => submit({ option }, from)} />
        ) : (
          <SelfJudged {...shown} answered={isAnswered ? answered : undefined} isJudged={Boolean(given)} onJudge={submit} />
        )}
        {isAnswered && <After {...answered} rightOption={rightOption} onNext={next} isMoving={hasMovedOn} />}
        <div className="-ml-4 flex flex-wrap pb-4" data-no-read>
          <ReadAloud />
          {props.canReport && <ReportButton questionId={q.id} />}
        </div>
      </SectionPage>
      {dialog}
    </>
  );
}

/** `given` is there as soon as it is sent, `answered` once the server has checked it. */
function Options({ rightOption, options, answered, given, onChoose }: { rightOption: React.Ref<HTMLButtonElement>; options: string[]; answered?: Answered; given?: GivenAnswer; onChoose: (index: number, from: Element) => void }) {
  const chosen = given && "option" in given ? given.option : undefined;
  const buttons = useRef<HTMLDivElement>(null);
  usePageKeys((key) => {
    if (/^[1-4]$/.test(key)) buttons.current?.querySelectorAll("button")[Number(key) - 1]?.click();
  });
  return (
    <div ref={buttons} role="group" aria-label="Answers" className="flex flex-col gap-2">
      {options.map((option, i) => {
        const checked = answered?.result.solution.answer === option ? "right" : i === chosen ? "wrong" : "rest";
        return (
          <AnswerOption
            key={option}
            ref={answered && checked === "right" ? rightOption : undefined}
            number={i + 1}
            text={option}
            state={answered ? checked : i === chosen ? "chosen" : "open"}
            disabled={given !== undefined}
            onClick={(e) => onChoose(i, e.currentTarget)}
          />
        );
      })}
    </div>
  );
}

/** Flashcards and open prompts: look at the answer, then judge yourself. */
function SelfJudged({ question: q, sessionId, answered, isJudged, onJudge }: Props & { answered?: Answered; isJudged: boolean; onJudge: (given: GivenAnswer, from: Element, notes?: string) => void }) {
  const { run, isPending } = useAction();
  const [revealed, setRevealed] = useState(q.solution);
  const [notes, setNotes] = useState("");
  const [ticked, setTicked] = useState<number[]>([]);
  const isOpen = q.type === "open";
  const endOfChecklist = useId();

  const solution = useRef<HTMLDivElement>(null);
  const [wasRevealed] = useState(Boolean(revealed));
  useEffect(() => {
    if (revealed && !wasRevealed) solution.current?.focus({ preventScroll: true });
  }, [revealed, wasRevealed]);

  if (!revealed)
    return (
      <>
        {isOpen && (
          <>
            <p className="text-muted-foreground">Sketch your answer first, out loud or in notes. Notes are not saved.</p>
            <Textarea aria-label="Your notes" placeholder="Components, data flow, trade-offs…" value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-28" />
          </>
        )}
        <ActionBar>
          <Button variant="section" size="lg" className="flex-1" disabled={isPending} onClick={() => run(() => revealAction({ sessionId, questionId: q.id }), setRevealed)}>
            {isOpen ? "Show model answer" : "Show answer"}
          </Button>
        </ActionBar>
      </>
    );

  return (
    <>
      {notes && <Prose className="border-2 border-input p-4 text-muted-foreground">{notes}</Prose>}
      <div ref={solution} tabIndex={-1} className="outline-none">
        {/* A text can be saved or hidden between the two, and what follows the score goes by the later one. */}
        <ModelAnswer solution={answered?.result.solution ?? revealed} className="border-2 border-section p-4 text-lg" />
      </div>
      {revealed.rubric && (
        <fieldset className="flex flex-col" disabled={isJudged}>
          <legend className="pb-1 font-bold">
            {answered ? `You covered ${ticked.length} of ${revealed.rubric.length} points.` : "Tick what your answer covered."}
          </legend>
          {revealed.rubric.map((point, i) => (
            <label key={i} className="flex min-h-11 items-start gap-3 py-2.5 leading-snug">
              <Checkbox
                checked={ticked.includes(i)}
                disabled={isJudged}
                onCheckedChange={(on) => setTicked((all) => (on ? [...all, i] : all.filter((x) => x !== i)))}
              />
              <span data-read>{point}</span>
            </label>
          ))}
          <span id={endOfChecklist} />
        </fieldset>
      )}
      {!answered && (
        <ActionBar>
          {isOpen ? (
            <ScoreButton end={endOfChecklist} ticked={ticked.length} total={revealed.rubric?.length ?? 0} disabled={isJudged} onScore={(from) => onJudge({ ticked }, from, notes)} />
          ) : (
            <>
              <Button variant="outline" size="lg" className="flex-1" disabled={isJudged} onClick={(e) => onJudge({ knewIt: false }, e.currentTarget)}>
                Missed it
              </Button>
              <Button variant="section" size="lg" className="flex-1" disabled={isJudged} onClick={(e) => onJudge({ knewIt: true }, e.currentTarget)}>
                Knew it
              </Button>
            </>
          )}
        </ActionBar>
      )}
    </>
  );
}

/** Leads to the checklist first. A score of nothing is possible, but it has to be meant. */
function ScoreButton({ end, ticked, total, disabled, onScore }: { end: string; ticked: number; total: number; disabled: boolean; onScore: (from: Element) => void }) {
  const { hasSeenEnd, readOn } = useReadToEnd(end);
  const canScore = hasSeenEnd || ticked > 0;
  return (
    <Button variant={ticked ? "section" : "outline"} size="lg" className="flex-1" disabled={disabled} onClick={(e) => (canScore ? onScore(e.currentTarget) : readOn())}>
      {ticked ? `Score my answer: ${ticked} of ${total}` : canScore ? "I covered none of them" : "Continue"}
      {!canScore && <ArrowDown aria-hidden />}
    </Button>
  );
}

function verdict({ shown, result }: Answered) {
  if (shown.question.type === "open") return result.isCorrect ? "Solid answer" : "Worth another pass";
  return result.isCorrect ? "Correct" : "Not quite";
}

/**
 * On a phone the reason would start below the screen. It comes up to the middle,
 * but the right answer stays in view above it.
 */
function showExplanation(explanation: Element, right: Element | null) {
  const wanted = explanation.getBoundingClientRect().top - innerHeight / 2;
  const allowed = right ? right.getBoundingClientRect().top - 16 : wanted;
  const top = Math.min(wanted, allowed);
  if (top > 0) scrollDown(top);
}

function After({ rightOption, onNext, isMoving, ...answered }: Answered & { rightOption: React.RefObject<HTMLButtonElement | null>; onNext: () => void; isMoving: boolean }) {
  const { shown, result, given, notes, phrase } = answered;
  const next = useRef<HTMLButtonElement>(null);
  const explanation = useRef<HTMLDivElement>(null);
  useEffect(() => {
    next.current?.focus({ preventScroll: true });
    if (explanation.current) showExplanation(explanation.current, rightOption.current);
  }, [rightOption]);
  return (
    <>
      <div ref={explanation} className="flex animate-appear flex-col gap-4">
        <Explanation solution={result.solution} />
        {(phrase || result.bonus > 0 || result.returnsOn) && (
          <p className="text-muted-foreground" data-no-read>
            {[
              phrase,
              result.bonus > 0 && `+${result.bonus} points for the finished review.`,
              result.returnsOn && `Comes back on ${formatDay(result.returnsOn, { weekday: "long", day: "numeric", month: "long" })}.`,
            ]
              .filter(Boolean)
              .join(" ")}
          </p>
        )}
        <AskQuestion material={questionMaterial({ ...shown.question, solution: result.solution, given: { answer: given, isCorrect: result.isCorrect, notes } })} />
      </div>
      <ActionBar>
        <p aria-hidden className={cn("min-w-0 flex-1 text-lg leading-tight font-extrabold", result.isCorrect ? "text-success" : "text-destructive")}>
          {verdict(answered)}
          {result.points > 0 && ` +${result.points} points`}
        </p>
        <Button ref={next} variant="section" size="lg" onClick={onNext} disabled={isMoving}>
          {result.isLast ? "Finish" : "Next question"}
        </Button>
      </ActionBar>
    </>
  );
}
