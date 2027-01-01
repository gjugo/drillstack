"use client";

import { useEffectEvent, useId, useLayoutEffect, useRef } from "react";

import { prefersLessMotion } from "@/lib/motion";

import { riseTime } from "./letter-fill";

/** Whether the day was full when each of the two was on the screen last. In memory only, like the letters. */
const wasFull: { gold?: boolean; badge?: boolean } = {};

type Day = { isFull: boolean; /** The user wants no celebrations. */ quiet: boolean };

/**
 * Plays something when the day has become full since the last look at it, and
 * never on a mere visit. Started by code: Next.js keeps a page that was left,
 * and an animation in CSS would play again when it is shown.
 */
function useNewFullDay(who: keyof typeof wasFull, { isFull, quiet }: Day, play: (easing: string) => void) {
  const onNewFullDay = useEffectEvent(() => {
    if (!quiet && !prefersLessMotion()) play(getComputedStyle(document.documentElement).getPropertyValue("--ease-out"));
  });
  // Before the first paint, or the badge would flash up in colour.
  useLayoutEffect(() => {
    const before = wasFull[who];
    wasFull[who] = isFull;
    if (before === false && isFull) onNewFullDay();
  }, [who, isFull]);
}

const [width, height] = [22, 7];

/** Gold that runs once across the letters, cell by cell, as soon as the last one has risen. Part of a drawing of 22 x 7 cells. */
export function DayGold({ letters, ...day }: Day & { letters: { x: number; path: string }[] }) {
  const id = useId();
  const layer = useRef<SVGGElement>(null);
  useNewFullDay("gold", day, (easing) => {
    const runs = Array.from({ length: width * height }, (_, i) => {
      const [x, y] = [i % width, Math.floor(i / width)];
      const cell = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      for (const [name, value] of Object.entries({ x, y, width: 1, height: 1, opacity: 0 })) cell.setAttribute(name, String(value));
      layer.current?.append(cell);
      const delay = riseTime + (x + height - 1 - y) * 22;
      return cell.animate([{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], { duration: 450, delay, easing }).finished;
    });
    void Promise.allSettled(runs).then(() => layer.current?.replaceChildren());
  });
  return (
    <>
      <clipPath id={id}>
        {letters.map(({ x, path }) => (
          <path key={x} d={path} clipRule="evenodd" transform={`translate(${x})`} />
        ))}
      </clipPath>
      <g ref={layer} clipPath={`url(#${id})`} className="fill-gold" />
    </>
  );
}

/** Around the badge of today: it takes its colour while the gold runs. */
export function WakingBadge({ children, ...day }: Day & { children: React.ReactNode }) {
  const badge = useRef<HTMLSpanElement>(null);
  useNewFullDay("badge", day, (easing) => {
    badge.current?.animate([{ filter: "grayscale(1)", opacity: 0.35, scale: "0.9" }, { filter: "grayscale(0)", opacity: 1, scale: "1" }], {
      duration: 350,
      delay: riseTime,
      fill: "backwards",
      easing,
    });
  });
  return <span ref={badge}>{children}</span>;
}
