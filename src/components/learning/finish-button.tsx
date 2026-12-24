"use client";

import { Check } from "lucide-react";
import { useRef } from "react";

import { finishAction } from "@/app/(app)/actions";
import { useCelebration } from "@/components/progress/celebration";
import { Button } from "@/components/ui/button";
import { useAction } from "@/lib/use-action";
import type { ContentKind } from "@/services/learning";

type Props = { kind: ContentKind; id: string; isDone: boolean; quiet: boolean };

export function FinishButton({ kind, id, isDone, quiet }: Props) {
  const { run, isPending } = useAction();
  const { celebrate, dialog } = useCelebration(quiet);
  const area = useRef<HTMLDivElement>(null);
  const [todo, done] = kind === "tutorial" ? ["Mark as read", "Read"] : ["Mark as done", "Done"];
  return (
    <div ref={area}>
      {isDone ? (
        <p role="status" className="flex min-h-12 items-center gap-2 font-semibold text-success">
          <Check aria-hidden className="size-5" /> {done}
        </p>
      ) : (
        <Button
          variant="section"
          size="lg"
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
