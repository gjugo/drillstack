"use client";

import { useRef, useState } from "react";

import { ActionBar, Heading } from "@/components/page";
import { StepsBar } from "@/components/progress/steps-bar";
import { ReadAloud } from "@/components/read-aloud";
import { Button } from "@/components/ui/button";
import { usePageKeys } from "@/lib/use-page-keys";

type Props = {
  steps: { title: string; content: React.ReactNode }[];
  /** Other ways to look at the lesson, such as the whole code. */
  views: { label: string; content: React.ReactNode }[];
  /** Shown instead of "Next" on the last step. */
  finish: React.ReactNode;
  /** Below everything else. */
  children?: React.ReactNode;
};

/** A lesson in small steps. The arrow keys work too. */
export function Steps({ steps, views, finish, children }: Props) {
  const [index, setIndex] = useState(0);
  const [view, setView] = useState<number>();
  const top = useRef<HTMLDivElement>(null);
  const isLast = index === steps.length - 1;

  function show(next: number, nextView?: number) {
    if (next < 0 || next >= steps.length) return;
    setIndex(next);
    setView(nextView);
    top.current?.scrollIntoView({ block: "start" });
  }

  // Areas that scroll sideways keep their arrow keys. Buttons have a tabindex too, but do not need them.
  usePageKeys((key) => {
    if (view !== undefined) return;
    if (key === "ArrowRight") show(index + 1);
    if (key === "ArrowLeft") show(index - 1);
  }, "pre, div[tabindex='0']");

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
        {children}
      </div>
    </div>
  );
}
