import { useEffect, useRef, useState } from "react";

import { scrollDown } from "@/lib/motion";

/** Room for the action bar at the lower edge of the screen. */
const bar = 88;
/** A second tap that follows within this many milliseconds was still meant for what the button did before. */
const doubleTap = 500;

/**
 * Whether the element with this id has come into view, and a way to scroll on
 * towards it. For actions that make sense only once somebody has read so far.
 * Without an id there is nothing to read first.
 */
export function useReadToEnd(id?: string) {
  const [hasSeenEnd, setHasSeenEnd] = useState(!id);
  const movedAt = useRef(0);
  useEffect(() => {
    movedAt.current = performance.now();
    const end = id && document.getElementById(id);
    if (!end) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    function finish() {
      const left = movedAt.current + doubleTap - performance.now();
      if (left > 0) timer = setTimeout(finish, left);
      else setHasSeenEnd(true);
    }
    // Everything above the screen counts too, for whoever jumps past the end.
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      observer.disconnect();
      finish();
    }, { rootMargin: `1000000px 0px -${bar}px 0px` });
    observer.observe(end);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [id]);
  function readOn() {
    movedAt.current = performance.now();
    scrollDown((innerHeight - bar) * 0.8);
  }
  return { hasSeenEnd, readOn };
}
