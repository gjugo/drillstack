"use client";

import { useOptimistic, useRef, useTransition } from "react";
import { toast } from "sonner";

import type { ActionResult } from "@/app/(app)/actions";

function useRun() {
  const [isPending, startTransition] = useTransition();
  const run = <T>(action: () => Promise<ActionResult<T>>, onDone?: (data: T) => void, onEnd?: () => void) =>
    startTransition(async () => {
      try {
        const result = await action();
        if (result.error !== undefined) toast.error(result.error);
        else onDone?.(result.data);
      } catch {
        toast.error("That was not saved. Check your connection and try again.");
      } finally {
        onEnd?.();
      }
    });
  return { run, isPending };
}

/** Runs one Server Action at a time and shows its problem, if there is one. */
export function useAction() {
  const { run, isPending } = useRun();
  const isBusy = useRef(false); // faster than the next render, so a double click is one call
  return {
    isPending,
    run<T>(action: () => Promise<ActionResult<T>>, onDone?: (data: T) => void) {
      if (isBusy.current) return;
      isBusy.current = true;
      run(action, onDone, () => void (isBusy.current = false));
    },
  };
}

/**
 * For switches: the new value shows at once and goes back if saving fails.
 * Several can be pressed without waiting for the first.
 */
export function useOptimisticAction<V, C = V>(
  value: V,
  save: (change: C) => Promise<ActionResult<unknown>>,
  apply: (now: V, change: C) => V = (_, change) => change as unknown as V,
) {
  const { run } = useRun();
  const [shown, show] = useOptimistic(value, apply);
  const set = (change: C) =>
    run(() => {
      show(change);
      return save(change);
    });
  return [shown, set] as const;
}
