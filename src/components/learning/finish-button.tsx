"use client";

import { Check } from "lucide-react";
import { useRef } from "react";

import { finishAction } from "@/app/(app)/actions";
import { useCelebration } from "@/components/progress/celebration";
import { Button } from "@/components/ui/button";
import { useAction } from "@/lib/use-action";
import type { ContentKind } from "@/services/learning";

type Props = { kind: ContentKind; id: string; isDone: boolean; quiet: boolean; /** Once it is done: the way on. */ next: React.ReactNode };

export function FinishButton({ kind, id, isDone, quiet, next }: Props) {
  const { run, isPending } = useAction();
  const { celebrate, dialog } = useCelebration(quiet);
  const area = useRef<HTMLDivElement>(null);
  const [todo, done] = kind === "tutorial" ? ["Mark as read", "Read"] : ["Mark as done", "Done"];
  return (
    <div ref={area} className="flex min-w-0 flex-1 items-center gap-4">
      {isDone ? (
        <>
          <p role="status" className="flex min-h-14 items-center gap-2 text-lg font-extrabold text-success">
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
