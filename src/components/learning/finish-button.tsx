"use client";

import { Check } from "lucide-react";
import { useRef, useState } from "react";

import { finishAction } from "@/app/(app)/actions";
import { useCelebration } from "@/components/progress/celebration";
import { Button } from "@/components/ui/button";
import { useAction } from "@/lib/use-action";
import { cn } from "@/lib/utils";
import type { ContentKind } from "@/services/learning";

type Props = { kind: ContentKind; id: string; isDone: boolean; quiet: boolean; /** Once it is done: the way on. */ next: React.ReactNode };

export function FinishButton({ kind, id, isDone, quiet, next }: Props) {
  const { run, isPending } = useAction();
  const { celebrate, dialog } = useCelebration(quiet);
  const [wasDone] = useState(isDone); // then nothing has happened that should be shown
  const area = useRef<HTMLDivElement>(null);
  const [todo, done] = kind === "tutorial" ? ["Mark as read", "Read"] : ["Mark as done", "Done"];
  return (
    <div ref={area} className="flex min-w-0 flex-1 items-center gap-4">
      {isDone ? (
        <>
          <p role="status" className={cn("flex min-h-14 origin-left items-center gap-2 text-lg font-extrabold text-success", !wasDone && "animate-in duration-200 ease-out fade-in-0 zoom-in-90")}>
            <Check aria-hidden className="size-5 stroke-3" /> {done}
          </p>
          {next}
        </>
      ) : (
        <Button
          variant="section"
          size="lg"
          className="flex-1"
          disabled={isPending}
          onClick={() => run(() => finishAction({ kind, id }), (celebration) => celebrate(celebration, area.current))}
        >
          {todo}
        </Button>
      )}
      {dialog}
    </div>
  );
}
