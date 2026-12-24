"use client";

import { useRef, useTransition } from "react";
import { toast } from "sonner";

type Result<T> = { data: T; error?: undefined } | { error: string };

/**
 * Runs a Server Action and shows its problem, if there is one. A second call
 * is ignored while the first one runs, except for switches (`allowMore`).
 */
export function useAction({ allowMore = false } = {}) {
  const [isPending, startTransition] = useTransition();
  const isBusy = useRef(false); // faster than the next render, so a double click is one call

  function run<T>(action: () => Promise<Result<T>>, onDone?: (data: T) => void) {
    if (isBusy.current && !allowMore) return;
    isBusy.current = true;
    startTransition(async () => {
      try {
        const result = await action();
        if (result.error !== undefined) toast.error(result.error);
        else onDone?.(result.data);
      } catch {
        toast.error("That was not saved. Check your connection and try again.");
      } finally {
        isBusy.current = false;
      }
    });
  }
  return { run, isPending };
}
