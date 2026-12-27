import { useEffect, useEffectEvent } from "react";

/** Areas that scroll sideways and need the arrow keys. Buttons have a tabindex too, but do not need them. */
export const scrollAreas = "pre, div[tabindex='0']";

type Key = Pick<KeyboardEvent, "metaKey" | "ctrlKey" | "altKey" | "target">;

/** The key belongs to the browser, or to one of these elements. */
export const isTaken = (e: Key, busy: string) => e.metaKey || e.ctrlKey || e.altKey || (e.target instanceof Element && e.target.closest(busy) !== null);

/** Keys that work on the whole page, except where somebody is typing or a dialog is open. */
export function usePageKeys(onKey: (key: string) => void, alsoBusy?: string) {
  const handle = useEffectEvent((e: KeyboardEvent) => {
    const busy = ["input", "textarea", "[role=dialog]", alsoBusy].filter(Boolean).join();
    if (isTaken(e, busy)) return;
    onKey(e.key);
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => handle(e);
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, []);
}
