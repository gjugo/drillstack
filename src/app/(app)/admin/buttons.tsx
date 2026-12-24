"use client";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { ContentType } from "@/config/settings";
import { useAction } from "@/lib/use-action";

import { hideAction, releaseAction, resolveReportsAction, testErrorAction } from "./actions";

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

/** Here the error is the success. Next.js marks errors of the server with a digest; a lost connection has none. */
async function causeError() {
  try {
    return await testErrorAction();
  } catch (error) {
    if (error instanceof Error && "digest" in error) return { data: undefined };
    throw error;
  }
}

export function TestErrorButton() {
  const { run, isPending } = useAction();
  return (
    <Button
      variant="outline"
      className="self-start"
      disabled={isPending}
      onClick={() => run(causeError, () => toast.success("The server had its error. Now look for the e-mail."))}
    >
      Send a test error
    </Button>
  );
}
