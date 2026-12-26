"use client";

import { ArrowDown, Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { finishAction } from "@/app/(app)/actions";
import { useCelebration } from "@/components/progress/celebration";
import { Button } from "@/components/ui/button";
import { useAction } from "@/lib/use-action";
import { useReadToEnd } from "@/lib/use-read-to-end";
import { cn } from "@/lib/utils";
import type { ContentKind } from "@/services/learning";

type Props = {
  kind: ContentKind;
  id: string;
  isDone: boolean;
  quiet: boolean;
  /** The id of the place where the text ends. Until that has been seen, the button only leads on. */
  end?: string;
  /** Once it is done: the way on. */
  next: React.ReactNode;
};

export function FinishButton({ kind, id, isDone, quiet, end, next }: Props) {
  const { run, isPending } = useAction();
  const { celebrate, dialog, isCelebrating } = useCelebration(quiet);
  const { hasSeenEnd: canFinish, readOn } = useReadToEnd(end);
  const [wasDone] = useState(isDone); // then nothing has happened that should be shown
  const area = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  // The button that had the focus is gone, here or the one that takes it back. A reward has it first, for as long as it is shown.
  const lastDone = useRef(isDone);
  useEffect(() => {
    if (isCelebrating || lastDone.current === isDone) return;
    lastDone.current = isDone;
    (isDone ? status : button).current?.focus({ preventScroll: true });
  }, [isDone, isCelebrating]);
  const [todo, done] = kind === "tutorial" ? ["Mark as read", "Read"] : ["Mark as done", "Done"];
  return (
    <div ref={area} className="flex min-w-0 flex-1 items-center gap-4">
      {isDone ? (
        <>
          <p ref={status} role="status" tabIndex={-1} className={cn("flex min-h-14 origin-left items-center gap-2 text-lg font-extrabold text-success outline-none", !wasDone && "animate-in duration-200 ease-out fade-in-0 zoom-in-90")}>
            <Check aria-hidden className="size-5 stroke-3" /> {done}
          </p>
          {next}
        </>
      ) : (
        <Button
          ref={button}
          variant={canFinish ? "section" : "outline"}
          size="lg"
          className="flex-1"
          disabled={isPending}
          onClick={canFinish ? () => run(() => finishAction({ kind, id }), (celebration) => celebrate(celebration, area.current)) : readOn}
        >
          {canFinish ? todo : "Continue"}
          {!canFinish && <ArrowDown aria-hidden />}
        </Button>
      )}
      {dialog}
    </div>
  );
}
