import { useCallback, useEffect, useRef, useState } from "react";

import type { ActionResult } from "@/lib/action";

const pause = 1000;
const retry = 5000;

export type SaveState = "saved" | "waiting" | { problem: string };

/**
 * Saves while the user writes: a second after the last key, and at once when
 * the page is left or hidden. What could not be saved stays on the screen and
 * is tried again: soon if the connection was lost, otherwise with the next
 * change or when the page is left or hidden.
 */
export function useSavedNotes(save: (notes: string) => Promise<ActionResult<unknown>>) {
  const [state, setState] = useState<SaveState>("saved");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const unsaved = useRef<string>(undefined);
  /** Counts what was sent. Only the last one may say how it ended, or an older text could be sent again after a newer one. */
  const sent = useRef(0);
  const latest = useRef(save);
  useEffect(() => void (latest.current = save));

  const flush = useCallback(async function flush() {
    clearTimeout(timer.current);
    const notes = unsaved.current;
    if (notes === undefined) return;
    unsaved.current = undefined;
    const turn = ++sent.current;
    let problem: string | undefined;
    let isLost = false;
    try {
      problem = (await latest.current(notes)).error;
    } catch {
      isLost = true;
      problem = "Check your connection; the app keeps trying.";
    }
    // Something newer is waiting or on its way already.
    if (unsaved.current !== undefined || turn !== sent.current) return;
    if (problem === undefined) return setState("saved");
    setState({ problem });
    unsaved.current = notes;
    if (isLost) timer.current = setTimeout(flush, retry);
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
      sent.current++;
    },
  };
}
