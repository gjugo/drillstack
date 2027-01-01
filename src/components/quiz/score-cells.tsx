"use client";

import { useLayoutEffect, useRef } from "react";

import type { SectionId } from "@/config/sections";
import { prefersLessMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** The set whose last question was answered just now. In memory only: after a reload its cells are simply there. */
let justFinished: SectionId | undefined;

/** Call it on the way from the last question to the result. */
export const noteFinished = (section: SectionId) => void (justFinished = section);

/**
 * One cell for each question, as many filled as were right. They do not say
 * which question was which. The numbers stand above them as text.
 */
export function ScoreCells({ section, right, total }: { section: SectionId; right: number; total: number }) {
  const cells = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (justFinished !== section) return;
    justFinished = undefined; // or they would fill again after Back
    if (!cells.current || prefersLessMotion()) return;
    const easing = getComputedStyle(cells.current).getPropertyValue("--ease-out");
    [...cells.current.children].slice(0, right).forEach((cell, i) => {
      cell.animate([{ backgroundColor: "transparent" }, {}], { duration: 200, delay: i * 40, fill: "backwards", easing });
    });
  }, [section, right]);
  return (
    <span ref={cells} aria-hidden className="flex flex-wrap gap-1 pt-2">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cn("size-6 border-2 border-current", i < right && "bg-current")} />
      ))}
    </span>
  );
}
