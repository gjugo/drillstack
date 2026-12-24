"use client";

import { useEffect, useRef, useState } from "react";

import { ReadAloud } from "@/components/read-aloud";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  steps: { title: string; content: React.ReactNode }[];
  /** Other ways to look at the lesson, such as the whole code. */
  views: { label: string; content: React.ReactNode }[];
  /** Shown instead of "Next" on the last step. */
  finish: React.ReactNode;
};

/** A lesson in small steps. The arrow keys work too. */
export function Steps({ steps, views, finish }: Props) {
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

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      // Areas that scroll sideways keep their arrow keys. Buttons have a tabindex too, but do not need them.
      const isBusy = e.target instanceof Element && e.target.closest("pre, div[tabindex='0'], input, textarea, [role=dialog]");
      if (view !== undefined || isBusy || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight") show(index + 1);
      if (e.key === "ArrowLeft") show(index - 1);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  const others = (
    <div className="flex flex-wrap gap-2">
      {views.map(({ label }, i) => i !== view && (
        <Button key={label} variant="ghost" className="text-section" onClick={() => show(index, i)}>
          {label}
        </Button>
      ))}
    </div>
  );

  return (
    <div ref={top} className="flex scroll-mt-4 flex-col gap-4" data-read-area>
      {view !== undefined ? (
        <>
          <h2 className="text-lg font-semibold">{views[view].label}</h2>
          {views[view].content}
          <Button variant="section" size="lg" onClick={() => show(index)}>
            Back to the steps
          </Button>
        </>
      ) : (
        <>
          <div className="flex gap-1" aria-hidden>
            {steps.map((_, i) => (
              <span key={i} className={cn("h-1.5 flex-1 rounded-full", i <= index ? "bg-section" : "bg-muted")} />
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2" data-no-read>
            <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
              Step {index + 1} of {steps.length}
            </p>
            <ReadAloud key={index} />
          </div>
          <h2 className="text-lg font-semibold">{steps[index].title}</h2>
          {steps[index].content}
          <div className="flex items-center gap-3 border-t pt-4">
            <Button variant="outline" size="lg" disabled={index === 0} onClick={() => show(index - 1)}>
              Back
            </Button>
            {isLast ? (
              finish
            ) : (
              <Button variant="section" size="lg" onClick={() => show(index + 1)}>
                Next
              </Button>
            )}
          </div>
        </>
      )}
      {others}
    </div>
  );
}
