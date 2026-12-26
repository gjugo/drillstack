"use client";

import { ArrowDown, Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { finishAction } from "@/app/(app)/actions";
import { useCelebration } from "@/components/progress/celebration";
import { Button } from "@/components/ui/button";
import { endOfText } from "@/lib/end-of-text";
import { useAction } from "@/lib/use-action";
import { useReadToEnd } from "@/lib/use-read-to-end";
import { cn } from "@/lib/utils";
import type { ContentKind } from "@/services/learning";

type Props = {
  kind: ContentKind;
  id: string;
  isDone: boolean;
  quiet: boolean;
  /** Once it is done: the way on. */
  next: React.ReactNode;
};

export function FinishButton({ kind, id, isDone, quiet, next }: Props) {
  const { run, isPending } = useAction();
  const { celebrate, dialog, isCelebrating } = useCelebration(quiet);
  const { hasSeenEnd, readOn } = useReadToEnd(endOfText);
  const [wasDone] = useState(isDone); // then nothing has happened that should be shown
  const area = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  // The button that had the focus is gone. A reward has it first, for as long as it is shown.
  useEffect(() => {
    if (isDone && !wasDone && !isCelebrating) status.current?.focus({ preventScroll: true });
  }, [isDone, wasDone, isCelebrating]);
  // Until the end of a tutorial has been seen, the button only leads on. A lesson has its button on the last step only, so there it has been read.
  const canFinish = kind !== "tutorial" || hasSeenEnd;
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
