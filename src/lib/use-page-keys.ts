import { useEffect, useEffectEvent } from "react";

/** Keys that work on the whole page, except where somebody is typing or a dialog is open. */
export function usePageKeys(onKey: (key: string) => void, alsoBusy?: string) {
  const handle = useEffectEvent((e: KeyboardEvent) => {
    const busy = ["input", "textarea", "[role=dialog]", alsoBusy].filter(Boolean).join();
    if (e.metaKey || e.ctrlKey || e.altKey || (e.target instanceof Element && e.target.closest(busy))) return;
    onKey(e.key);
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => handle(e);
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, []);
}
