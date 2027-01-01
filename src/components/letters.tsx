import { sections, type SectionId } from "@/config/sections";
import { cn } from "@/lib/utils";

import { DayGold } from "./day-gold";
import { LetterFill } from "./letter-fill";

/** DRILL on a grid of 22 x 7 cells: strokes 1.5 cells wide, corners cut once. */
const word = [
  { x: 0, path: "M0 0H3.5L5 1.5V5.5L3.5 7H0ZM1.5 1.5V5.5H2.9L3.5 4.9V2.1L2.9 1.5Z" },
  { x: 5.5, path: "M0 0H4L5 1V3L4 4L5.5 6.25V7H3.5L1.5 4V7H0ZM1.5 1.5V2.5H3.5V1.5Z" },
  { x: 11.5, path: "M0 0H1L1.5 0.5V7H0Z" },
  { x: 13.5, path: "M0 0H1.5V5.5H3.5L4 6V7H0Z" },
  { x: 18, path: "M0 0H1.5V5.5H3.5L4 6V7H0Z" },
];

/** One coloured cell in each letter. They slide along the grid to their place when the page opens. */
const cells = [
  { section: "tutorial", x: 0, y: 5, from: "0 -4px" },
  { section: "mix", x: 9, y: 2, from: "-3px 0" },
  { section: "code", x: 12, y: 3, from: "0 3px" },
  { section: "design", x: 16, y: 6, from: "-2px 0" },
  { section: undefined, x: 18, y: 1, from: "0 4px" },
];

/** The same letters 4 cells high with strokes of one cell, one for each part of the day. */
const single: Record<SectionId, { width: number; path: string }> = {
  review: { width: 3, path: "M0 0H2L3 1V3L2 4H0ZM1 1V3H1.75L2 2.75V1.25L1.75 1Z" },
  tutorial: { width: 3, path: "M0 0H2.5L3 0.5V2L2.5 2.5L3 3.5V4H2L1 2.5V4H0ZM1 1V1.5H2V1Z" },
  mix: { width: 1, path: "M0 0H0.5L1 0.5V4H0Z" },
  code: { width: 2.5, path: "M0 0H1V3H2L2.5 3.5V4H0Z" },
  design: { width: 2.5, path: "M0 0H1V3H2L2.5 3.5V4H0Z" },
};

/** With `rises` it fills from the bottom while it scrolls into view. */
export function Letter({ id, rises, className }: { id: SectionId; rises?: boolean; className?: string }) {
  const { width, path } = single[id];
  return (
    <Drawing width={width} height={4} className={cn(rises && "rises-here", className)}>
      {rises && <path d={path} fillRule="evenodd" className="fill-foreground/12" />}
      <path d={path} fillRule="evenodd" className={cn(rises && "rises")} />
    </Drawing>
  );
}

/** DRILL across the page, on a phone in half cells. Decoration: the name is in the header. */
export function Drill() {
  return (
    <Drawing width={22} height={7} className="[--unit:calc(var(--cell)/2)] md:[--unit:var(--cell)]">
      {word.map(({ x, path }) => (
        <path key={x} d={path} fillRule="evenodd" transform={`translate(${x})`} />
      ))}
      {cells.map(({ section, x, y, from }, i) => (
        <rect
          key={x}
          data-section={section}
          x={x}
          y={y}
          width={1}
          height={1}
          className={cn("animate-slide", section ? "fill-band" : "fill-gold")}
          style={{ "--from": from, animationDelay: `${i * 90}ms` } as React.CSSProperties}
        />
      ))}
    </Drawing>
  );
}

/** DRILL as the user's day: each part of the day fills its letter from the bottom, and gold runs across a day that has just become full. Decoration: the parts stand below as text. */
export function DayWord({ shares, isFull, quiet }: { shares: Record<SectionId, number>; isFull: boolean; quiet: boolean }) {
  return (
    <Drawing width={22} height={7} className="[--unit:calc(var(--cell)/2)]">
      {sections.map(({ id }, i) => {
        const { x, path } = word[i];
        const letter = { d: path, fillRule: "evenodd", transform: `translate(${x})` } as const;
        return (
          <g key={id} data-section={id}>
            <path {...letter} className="fill-foreground/12" />
            <LetterFill {...letter} id={id} share={shares[id]} className="fill-band" />
          </g>
        );
      })}
      <DayGold letters={word} isFull={isFull} quiet={quiet} />
    </Drawing>
  );
}

/** Ink in the colour of the section, with the grid of the page continued over it. One unit is a cell, or `--unit`. */
function Drawing({ width, height, className, children }: { width: number; height: number; className?: string; children: React.ReactNode }) {
  const lines = [
    ...Array.from({ length: Math.ceil(width) }, (_, x) => `M${x} 0V${height}`),
    ...Array.from({ length: height }, (_, y) => `M0 ${y}H${width}`),
  ].join("");
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${width} ${height}`}
      className={cn("fill-band", className)}
      style={{ width: `calc(var(--unit, var(--cell)) * ${width})`, height: `calc(var(--unit, var(--cell)) * ${height})` }}
    >
      {children}
      <path d={lines} vectorEffect="non-scaling-stroke" className="fill-none stroke-background/45 stroke-1" />
    </svg>
  );
}
