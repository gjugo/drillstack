"use client";

import { Undo2 } from "lucide-react";

import { reopenAction } from "@/app/(app)/actions";
import { Button } from "@/components/ui/button";
import { useAction } from "@/lib/use-action";
import type { ContentKind } from "@/services/learning";

/** Takes back "Mark as read" or "Mark as done", on the same day only. */
export function UndoButton({ kind, id }: { kind: ContentKind; id: string }) {
  const { run, isPending } = useAction();
  return (
    <Button variant="outline" className="self-start" disabled={isPending} onClick={() => run(() => reopenAction({ kind, id }))} data-no-read>
      <Undo2 aria-hidden />
      {kind === "tutorial" ? "Mark as not read" : "Mark as not done"}
    </Button>
  );
}
