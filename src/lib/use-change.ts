import { useEffectEvent, useLayoutEffect } from "react";

/** What was on the screen last. In memory only: after a reload nothing has changed. */
const seen = new Map<string, unknown>();

/**
 * Calls `onChange` when the value is another one than at the last look, even on
 * a page that was left in between, and never on a mere visit. For animations
 * that play once: Next.js keeps a page that was left, and one in CSS would play
 * again when it is shown. `key` is one place on the screen.
 */
export function useChange<T>(key: string, value: T, onChange: (before: T) => void) {
  const onNewValue = useEffectEvent(onChange);
  // Before the first paint, or the new state would flash up.
  useLayoutEffect(() => {
    const before = seen.get(key) as T | undefined;
    seen.set(key, value);
    if (before !== undefined && before !== value) onNewValue(before);
  }, [key, value]);
}
