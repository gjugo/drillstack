"use client";

import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";

import { ActionBar, Heading } from "@/components/page";
import { StepsBar } from "@/components/progress/steps-bar";
import { ReadAloud } from "@/components/read-aloud";
import { Button } from "@/components/ui/button";
import { CurrentStep } from "@/lib/current-step";
import { scrollAreas, usePageKeys } from "@/lib/use-page-keys";

type Props = {
  steps: { title: string; content: React.ReactNode }[];
  /** Other ways to look at the lesson, such as the whole code. */
  views: { label: string; content: React.ReactNode }[];
  /** Shown instead of "Next" on the last step. */
  finish: React.ReactNode;
  /** Below everything else. */
  children?: React.ReactNode;
};

/** The number of the step in the address, so that a reload or a tab that the phone has closed comes back to it. */
const param = "step";

function stepIn(params: URLSearchParams, count: number) {
  const step = Number(params.get(param));
  return Number.isInteger(step) && step >= 1 && step <= count ? step - 1 : 0;
}

/** A lesson in small steps. The arrow keys work too. */
export function Steps({ steps, views, finish, children }: Props) {
  const params = useSearchParams();
  const [index, setIndex] = useState(() => stepIn(params, steps.length));
  const [view, setView] = useState<number>();
  const top = useRef<HTMLDivElement>(null);
  const isLast = index === steps.length - 1;

  function show(next: number, nextView?: number) {
    if (next < 0 || next >= steps.length) return;
    setIndex(next);
    setView(nextView);
    const url = new URL(location.href);
    url.searchParams.set(param, String(next + 1));
    history.replaceState(null, "", url); // one entry for the lesson, so "Back" leaves it
    top.current?.scrollIntoView({ block: "start" });
  }

  usePageKeys((key) => {
    if (view !== undefined) return;
    if (key === "ArrowRight") show(index + 1);
    if (key === "ArrowLeft") show(index - 1);
  }, scrollAreas);

  return (
    <div ref={top} className="flex flex-1 scroll-mt-4 flex-col gap-5" data-read-area>
      {view !== undefined ? (
        <>
          <Heading className="text-balance">{views[view].label}</Heading>
          {views[view].content}
          <ActionBar>
            <Button variant="section" size="lg" className="flex-1" onClick={() => show(index)}>
              Back to the steps
            </Button>
          </ActionBar>
        </>
      ) : (
        <>
          <div className="flex flex-col gap-2 text-section" data-no-read>
            <StepsBar done={index + 1} total={steps.length} />
            <div className="flex min-h-11 items-center justify-between gap-2">
              <p className="font-bold tabular-nums" aria-live="polite">
                Step {index + 1} of {steps.length}
              </p>
              <ReadAloud key={index} />
            </div>
          </div>
          <Heading className="text-balance">{steps[index].title}</Heading>
          {steps[index].content}
          <ActionBar>
            <Button variant="outline" size="lg" className="px-4" disabled={index === 0} onClick={() => show(index - 1)}>
              Back
            </Button>
            {isLast ? (
              finish
            ) : (
              <Button variant="section" size="lg" className="flex-1" onClick={() => show(index + 1)}>
                Next
              </Button>
            )}
          </ActionBar>
        </>
      )}
      <div className="flex flex-wrap gap-2 border-t pt-4" data-no-read>
        {views.map(({ label }, i) => i !== view && (
          <Button key={label} variant="outline" onClick={() => show(index, i)}>
            {label}
          </Button>
        ))}
      </div>
      {/* The same below every step, so it is not read aloud with each of them. */}
      <div className="flex flex-col gap-5" data-no-read>
        <CurrentStep value={{ number: index + 1, total: steps.length, title: steps[index].title }}>{children}</CurrentStep>
      </div>
    </div>
  );
}
