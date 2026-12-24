"use client";

import { Button } from "@/components/ui/button";
import type { ContentType } from "@/config/settings";
import { useAction } from "@/lib/use-action";

import { hideAction, releaseAction, resolveReportsAction } from "./actions";

type ItemProps = { type: ContentType; id: string };

/** One draft, or all of a type. */
export function ReleaseButton({ type, ids }: { type: ContentType; ids: string[] }) {
  const { run, isPending } = useAction();
  return (
    <Button
      aria-label={ids.length > 1 ? undefined : `Release ${ids[0]}`}
      disabled={isPending}
      onClick={() => run(() => releaseAction({ type, ids }))}
    >
      {ids.length > 1 ? `Release all ${ids.length}` : "Release"}
    </Button>
  );
}

export function HideButton({ type, id }: ItemProps) {
  const { run, isPending } = useAction();
  return (
    <Button variant="outline" aria-label={`Hide ${id}`} disabled={isPending} onClick={() => run(() => hideAction({ type, id }))}>
      Hide
    </Button>
  );
}

export function ResolveButton({ questionId }: { questionId: string }) {
  const { run, isPending } = useAction();
  return (
    <Button aria-label={`Done: ${questionId}`} disabled={isPending} onClick={() => run(() => resolveReportsAction({ questionId }))}>
      Done
    </Button>
  );
}
