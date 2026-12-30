import { useCallback, useEffect, useRef } from "react";

/** For a screen that has replaced another one without a new page: it starts at the top, its title is read out, and Tab goes on from there. */
export function focusTitle() {
  window.scrollTo(0, 0);
  // Next.js keeps the page that was left, hidden, and it has a title too.
  const title = [...document.querySelectorAll<HTMLElement>("main h1")].find((h1) => h1.getClientRects().length > 0);
  if (!title) return;
  title.tabIndex = -1;
  title.style.outline = "none"; // it is no control
  title.focus({ preventScroll: true });
}

/** For a component that shows one item after the other. */
export function useFocusTitleOnChange(id: string) {
  const lastId = useRef(id);
  useEffect(() => {
    if (lastId.current !== id) focusTitle();
    lastId.current = id;
  }, [id]);
}

/**
 * For a click that takes away the component itself, and with it the focus. The
 * returned function says before whether that will happen; then the title of
 * what follows gets the focus.
 */
export function useFocusTitleAfter() {
  const isLeaving = useRef(false);
  useEffect(
    () => () => {
      if (isLeaving.current) focusTitle();
    },
    [],
  );
  return useCallback((value: boolean) => void (isLeaving.current = value), []);
}
