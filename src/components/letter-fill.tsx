"use client";

import { useLayoutEffect, useRef } from "react";

import type { SectionId } from "@/config/sections";
import { prefersLessMotion } from "@/lib/motion";

/** The shares that were on the screen last. In memory only: after a reload the letters are simply there. */
const seen: Partial<Record<SectionId, number>> = {};

/** How long a letter rises, in milliseconds. */
export const riseTime = 600;

const clip = (share: number) => `inset(${(1 - share) * 100}% 0 0)`;

/** One letter in colour up to its share. It rises when there is more than last time, and never on a mere visit. */
export function LetterFill({ id, share, ...props }: { id: SectionId; share: number } & React.ComponentProps<"path">) {
  const path = useRef<SVGPathElement>(null);
  // Before the first paint, or the new height would flash up.
  useLayoutEffect(() => {
    const before = seen[id];
    seen[id] = share;
    if (!path.current || before === undefined || before >= share || prefersLessMotion()) return;
    const easing = getComputedStyle(path.current).getPropertyValue("--ease-out");
    path.current.animate([{ clipPath: clip(before) }, { clipPath: clip(share) }], { duration: riseTime, easing });
  }, [id, share]);
  return <path ref={path} style={{ clipPath: clip(share) }} {...props} />;
}
