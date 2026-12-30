import { useCallback, useEffect, useRef, useState } from "react";

import type { ActionResult } from "@/lib/action";

const pause = 1000;
const retry = 5000;

export type SaveState = "saved" | "waiting" | { problem: string };

/**
 * Saves while the user writes: a second after the last key, and at once when
 * the page is left or hidden. What could not be saved stays on the screen and
 * is tried again.
 */
export function useSavedNotes(save: (notes: string) => Promise<ActionResult<unknown>>) {
  const [state, setState] = useState<SaveState>("saved");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const unsaved = useRef<string>(undefined);
  const latest = useRef(save);
  useEffect(() => void (latest.current = save));

  const flush = useCallback(async function flush() {
    clearTimeout(timer.current);
    const notes = unsaved.current;
    if (notes === undefined) return;
    unsaved.current = undefined;
    let problem: string | undefined;
    let isLost = false;
    try {
      problem = (await latest.current(notes)).error;
    } catch {
      isLost = true;
      problem = "Check your connection; the app keeps trying.";
    }
    // Something newer is on its way already.
    if (unsaved.current !== undefined) return;
    if (problem === undefined) return setState("saved");
    setState({ problem });
    if (!isLost) return;
    unsaved.current = notes;
    timer.current = setTimeout(flush, retry);
  }, []);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      void flush();
    };
  }, [flush]);

  return {
    state,
    change(notes: string) {
      unsaved.current = notes;
      setState("waiting");
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, pause);
    },
    /** For when another action takes the notes along. */
    drop() {
      clearTimeout(timer.current);
      unsaved.current = undefined;
    },
  };
}
