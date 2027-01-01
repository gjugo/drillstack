"use client";

import { useId, useRef } from "react";

import { play } from "@/lib/motion";
import { useChange } from "@/lib/use-change";

import { riseTime } from "./letter-fill";

type Day = { isFull: boolean; /** The user wants no celebrations. */ quiet: boolean };

const [width, height] = [22, 7];
/** The cells that light up together: each diagonal, from the lower left corner to the upper right one. */
const diagonals = Array.from({ length: width + height - 1 }, (_, i) =>
  Array.from({ length: height }, (_, up) => ({ x: i - up, y: height - 1 - up }))
    .filter(({ x }) => x >= 0 && x < width)
    .map(({ x, y }) => `M${x} ${y}h1v1h-1z`)
    .join(""),
);

/** Gold that runs once across the letters, cell by cell, as soon as the last one has risen. Part of a drawing of 22 x 7 cells. */
export function DayGold({ letters, isFull, quiet }: Day & { letters: { x: number; path: string }[] }) {
  const id = useId();
  const layer = useRef<SVGGElement>(null);
  useChange("gold", isFull, () => {
    if (!isFull || quiet) return;
    const runs = diagonals.map((d, i) => {
      const cells = document.createElementNS("http://www.w3.org/2000/svg", "path");
      cells.setAttribute("d", d);
      cells.setAttribute("opacity", "0");
      layer.current?.append(cells);
      return play(cells, [{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], { duration: 450, delay: riseTime + i * 22 })?.finished;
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
export function WakingBadge({ isFull, quiet, children }: Day & { children: React.ReactNode }) {
  const badge = useRef<HTMLSpanElement>(null);
  useChange("badge", isFull, () => {
    if (!isFull || quiet) return;
    play(badge.current, [{ filter: "grayscale(1)", opacity: 0.35, scale: "0.9" }, { filter: "grayscale(0)", opacity: 1, scale: "1" }], {
      duration: 350,
      delay: riseTime,
      fill: "backwards",
    });
  });
  return <span ref={badge}>{children}</span>;
}
