"use client";

import { ArrowDown } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";

import { revealPhaseAction, saveNotesAction, scorePhaseAction } from "@/app/(app)/actions";
import { Diagram } from "@/components/diagram/diagram";
import { Fold } from "@/components/fold";
import { ActionBar, BandTitle, Heading, SectionPage } from "@/components/page";
import { StepsBar } from "@/components/progress/steps-bar";
import { ReadAloud } from "@/components/read-aloud";
import { Prose } from "@/components/text";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { barNames, phaseNames } from "@/config/labels";
import { maxNotesLength } from "@/config/settings";
import { bars, phaseMinutes } from "@/domain/practice";
import { focusTitle, useFocusTitleAfter } from "@/lib/focus-title";
import { useAction } from "@/lib/use-action";
import { useReadToEnd } from "@/lib/use-read-to-end";
import type { PracticePage } from "@/services/practice";

import { Timer } from "./timer";
import { useSavedNotes, type SaveState } from "./use-saved-notes";

type Props = Extract<PracticePage, { status: "phase" }>;
type Revealed = NonNullable<Props["phase"]["revealed"]>;

/** One phase after the other. The server says which one, so a reload goes on where the user was. */
export function PracticePlayer(props: Props) {
  const { id } = props.phase;
  const lastId = useRef(id);
  useEffect(() => {
    if (lastId.current !== id) focusTitle();
    lastId.current = id;
  }, [id]);
  return <Phase key={`${props.practiceId} ${id}`} {...props} />;
}

function Phase({ question, title, practiceId, number, total, next, phase, earlier }: Props) {
  const { id, prompt, hints, seconds, revealed } = phase;
  const isRunning = !revealed;
  const clock = useClock(seconds, isRunning);
  return (
    <SectionPage
      section="design"
      back={{ href: "/design", label: "Design" }}
      data-read-area
      data-phase={id}
      corner={<Timer seconds={seconds} read={isRunning ? clock : undefined} minutes={phaseMinutes[id]} />}
      band={
        <>
          <StepsBar done={number - (revealed ? 0 : 1)} total={total} />
          <p className="leading-snug font-medium" data-no-read>
            {title} · Phase {number} of {total}
          </p>
          <BandTitle>{phaseNames[id]}</BandTitle>
          {/* On a phone the question is in a fold on the paper: it would fill half of the screen. */}
          <p className="leading-relaxed whitespace-pre-line max-lg:hidden" data-no-read>
            {question.prompt}
          </p>
        </>
      }
    >
      <div className="lg:hidden">
        <Fold title="The question" open={number === 1 && !revealed}>
          <Prose>{question.prompt}</Prose>
        </Fold>
      </div>
      <Prose className="max-w-prose text-lg font-medium">{prompt}</Prose>
      {revealed ? (
        <Compare practiceId={practiceId} phase={id} notes={phase.notes} revealed={revealed} next={next} />
      ) : (
        <Write practiceId={practiceId} phase={id} saved={phase.notes} hints={hints} clock={clock} />
      )}
      {earlier.length > 0 && (
        <div className="flex flex-col [&>details+details]:border-t-0" data-no-read>
          {earlier.map((e) => (
            <Fold key={e.id} title={`Look back: ${phaseNames[e.id]}`}>
              {e.notes.trim() && <Notes text={e.notes} />}
              <Heading size="sm">Reference answer</Heading>
              <Prose className="max-w-prose">{e.answer}</Prose>
            </Fold>
          ))}
        </div>
      )}
      <div className="-ml-4 pb-4" data-no-read>
        <ReadAloud />
      </div>
    </SectionPage>
  );
}

/** Goes on from the saved seconds and stands still while the page is not shown. */
function useClock(seconds: number, isRunning: boolean) {
  const past = useRef(seconds);
  const since = useRef<number>(undefined);
  const read = useCallback(() => past.current + (since.current === undefined ? 0 : (Date.now() - since.current) / 1000), []);
  useEffect(() => {
    if (!isRunning) return;
    since.current = Date.now();
    return () => {
      past.current = read();
      since.current = undefined;
    };
  }, [isRunning, read]);
  return read;
}

type WriteProps = Pick<Props, "practiceId"> & { phase: Props["phase"]["id"]; saved: string; hints: string[]; clock: () => number };

function Write({ practiceId, phase, saved, hints, clock }: WriteProps) {
  const { run, isPending } = useAction();
  const [notes, setNotes] = useState(saved);
  const workWith = (notes: string) => ({ practiceId, phase, notes, seconds: Math.floor(clock()) });
  const { state, change, drop } = useSavedNotes((notes) => saveNotesAction(workWith(notes)));
  const status = useId();

  function compare() {
    drop();
    // If this fails, the notes are not saved yet.
    run(async () => {
      try {
        const result = await revealPhaseAction(workWith(notes));
        if (result.error !== undefined) change(notes);
        return result;
      } catch (error) {
        change(notes);
        throw error;
      }
    });
  }

  return (
    <>
      <div className="flex flex-col gap-1">
        <Textarea
          aria-label="Your notes"
          aria-describedby={status}
          placeholder="Write it down, or say it out loud."
          value={notes}
          maxLength={maxNotesLength}
          readOnly={isPending}
          onChange={(e) => {
            setNotes(e.target.value);
            change(e.target.value);
          }}
          className="min-h-48 lg:min-h-96"
        />
        <SaveNote id={status} state={state} hasNotes={notes !== ""} />
      </div>
      <Hints hints={hints} />
      <ActionBar>
        <Button variant={notes.trim() ? "section" : "outline"} size="lg" className="flex-1" disabled={isPending} onClick={compare}>
          {notes.trim() ? "Compare" : "Compare without notes"}
        </Button>
      </ActionBar>
    </>
  );
}

function SaveNote({ id, state, hasNotes }: { id: string; state: SaveState; hasNotes: boolean }) {
  const isProblem = typeof state === "object";
  return (
    <p id={id} role={isProblem ? "alert" : undefined} className={isProblem ? "text-sm text-destructive" : "text-sm text-muted-foreground"} data-no-read>
      {isProblem ? `Not saved. ${state.problem}` : state === "waiting" ? "Saving…" : hasNotes ? "Saved" : "Your notes are saved while you write."}
    </p>
  );
}

/** One at a time: the first is a nudge, the last nearly a pointer to the answer. */
function Hints({ hints }: { hints: string[] }) {
  const [shown, setShown] = useState(1);
  return (
    <Fold title={hints.length > 1 ? `Hints (${hints.length})` : "Hint"}>
      <ol className="flex flex-col gap-3">
        {hints.slice(0, shown).map((hint, i) => (
          <li key={i} className="max-w-prose animate-appear leading-relaxed">
            {hint}
          </li>
        ))}
      </ol>
      {shown < hints.length && (
        <Button variant="outline" className="self-start" onClick={() => setShown(shown + 1)}>
          Another hint
        </Button>
      )}
    </Fold>
  );
}

const Notes = ({ text }: { text: string }) => <Prose className="border-2 border-input p-4 break-words text-muted-foreground">{text}</Prose>;

type CompareProps = Pick<Props, "practiceId" | "next"> & { phase: Props["phase"]["id"]; notes: string; revealed: Revealed };

function Compare({ practiceId, phase, notes, revealed: { answer, diagram, points }, next }: CompareProps) {
  const { run, isPending } = useAction();
  const [ticked, setTicked] = useState<number[]>([]);
  const end = useId();
  const { hasSeenEnd, readOn } = useReadToEnd(end);
  const setIsFinishing = useFocusTitleAfter();
  const canScore = hasSeenEnd || ticked.length > 0;
  const hasNotes = notes.trim() !== "";

  // The button that was pressed is gone. After a reload the focus stays where the browser puts it.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (document.activeElement !== document.body || !heading.current) return;
    if (window.scrollY > 0) heading.current.scrollIntoView({ block: "start" });
    heading.current.focus({ preventScroll: true });
  }, []);

  function goOn() {
    if (!canScore) return readOn();
    setIsFinishing(!next);
    run(() => scorePhaseAction({ practiceId, phase, ticked }));
  }

  return (
    <>
      {hasNotes && (
        <div className="lg:hidden" data-no-read>
          <Fold title="Your notes">
            <Notes text={notes} />
          </Fold>
        </div>
      )}
      <div className="grid animate-appear gap-6 lg:grid-flow-col lg:auto-cols-fr">
        {hasNotes && (
          <section className="flex flex-col gap-2 max-lg:hidden" data-no-read>
            <Heading size="sm">Your notes</Heading>
            <Notes text={notes} />
          </section>
        )}
        <section className="flex flex-col gap-2">
          <Heading size="sm" ref={heading} tabIndex={-1} className="scroll-mt-4 outline-none">
            Reference answer
          </Heading>
          <Prose className="max-w-prose">{answer}</Prose>
        </section>
      </div>
      {diagram && <Diagram diagram={diagram} />}
      <fieldset className="flex flex-col" disabled={isPending}>
        <legend className="pb-1 text-xl font-extrabold tracking-[-0.02em]">Tick what you had.</legend>
        {bars.map((level) => {
          const own = points.map((point, i) => ({ ...point, i })).filter((p) => p.level === level);
          return (
            own.length > 0 && (
              <div key={level} role="group" aria-label={barNames[level]} className="pt-2">
                <p className="font-bold text-muted-foreground">{barNames[level]}</p>
                {own.map(({ text, i }) => (
                  <label key={i} className="flex min-h-11 items-start gap-3 py-2.5 leading-snug">
                    <Checkbox checked={ticked.includes(i)} disabled={isPending} onCheckedChange={(on) => setTicked((all) => (on ? [...all, i] : all.filter((x) => x !== i)))} />
                    <span data-read>{text}</span>
                  </label>
                ))}
              </div>
            )
          );
        })}
        <span id={end} />
      </fieldset>
      <ActionBar>
        <p className="min-w-0 flex-1 leading-tight font-bold tabular-nums">
          {ticked.length} of {points.length} covered
        </p>
        <Button variant={canScore ? "section" : "outline"} size="lg" disabled={isPending} onClick={goOn}>
          {!canScore ? "Continue" : next ? "Next phase" : "Show my report"}
          {!canScore && <ArrowDown aria-hidden />}
        </Button>
      </ActionBar>
    </>
  );
}
