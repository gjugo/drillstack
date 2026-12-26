import { useEffect, useState } from "react";

import { prefersLessMotion } from "@/lib/motion";

/** Room for the action bar at the lower edge of the screen. */
const bar = 88;

/**
 * Whether the element with this id has come into view, and a way to scroll on
 * towards it. For actions that make sense only once somebody has read so far.
 */
export function useReadToEnd(id: string) {
  const [hasSeenEnd, setHasSeenEnd] = useState(false);
  useEffect(() => {
    const end = document.getElementById(id);
    if (!end) return;
    // Everything above the screen counts too, for whoever jumps past the end.
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setHasSeenEnd(true), { rootMargin: `1000000px 0px -${bar}px 0px` });
    observer.observe(end);
    return () => observer.disconnect();
  }, [id]);
  const readOn = () => window.scrollBy({ top: (innerHeight - bar) * 0.8, behavior: prefersLessMotion() ? "instant" : "smooth" });
  return { hasSeenEnd, readOn };
}
