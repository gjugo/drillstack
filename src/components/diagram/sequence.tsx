import type { Sequence as SequenceData } from "@/content/lesson";
import { cn } from "@/lib/utils";

import { fitsOnPhone, SwipeHint } from "./swipe-hint";

const column = 150;
const row = 44;
const top = 56;
/** About the width of a letter. */
const letter = 7;

const kindClasses = {
  ok: { line: "stroke-section", head: "fill-section", text: "fill-foreground" },
  deny: { line: "stroke-destructive", head: "fill-destructive", text: "fill-destructive" },
  note: { line: "stroke-muted-foreground", head: "fill-muted-foreground", text: "fill-muted-foreground" },
};

/** Who talks to whom, from top to bottom. */
export function Sequence({ sequence: { actors, messages } }: { sequence: SequenceData }) {
  const height = top + messages.length * row + 10;
  const x = (actor: string) => 20 + column / 2 + actors.indexOf(actor) * column;
  // The text of an internal step stands to the right of its actor, so the last one may need more room.
  const ends = messages.map((m) => (m.from === m.to ? x(m.from) + 28 + m.text.length * letter + 10 : 0));
  const width = Math.max(actors.length * column + 40, ...ends);
  const picture = (
    <div tabIndex={0} className="overflow-x-auto rounded-lg border bg-background" data-no-read>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        className="mx-auto block max-w-none"
        role="img"
        aria-label={messages.map((m) => `${m.from} to ${m.to}: ${m.text}`).join("; ")}
      >
        {actors.map((actor) => (
          <g key={actor}>
            <line x1={x(actor)} x2={x(actor)} y1={38} y2={height - 6} className="stroke-border" strokeDasharray="4 4" />
            <rect x={x(actor) - 65} y={8} width={130} height={30} rx={6} className="fill-card stroke-border" />
            <text x={x(actor)} y={28} textAnchor="middle" className="fill-foreground text-[13px] font-medium">
              {actor}
            </text>
          </g>
        ))}
        {messages.map(({ from, to, text, kind }, i) => {
          const y = top + i * row + 26;
          const [x1, x2] = [x(from), x(to)];
          const direction = Math.sign(x2 - x1);
          const { line, head, text: textClass } = kindClasses[kind];
          // an internal step is a small loop beside the line of its actor
          const path = direction ? `M${x1} ${y}H${x2 - direction * 8}` : `M${x1} ${y - 8}h22v14h-14`;
          const tip = direction ? x2 : x1;
          const back = direction ? -direction * 9 : 9;
          const tipY = direction ? y : y + 6;
          return (
            <g key={i}>
              <path d={path} className={cn("fill-none", line)} strokeWidth={1.75} />
              <polygon points={`${tip},${tipY} ${tip + back},${tipY - 5} ${tip + back},${tipY + 5}`} className={head} />
              <text
                x={direction ? (x1 + x2) / 2 : x1 + 28}
                y={direction ? y - 7 : y + 3}
                textAnchor={direction ? "middle" : "start"}
                className={cn("text-[12px]", textClass)}
              >
                {text}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
  if (fitsOnPhone(width)) return picture;
  return (
    <figure className="flex flex-col gap-2">
      {picture}
      <figcaption className="text-sm" data-no-read>
        <SwipeHint />
      </figcaption>
    </figure>
  );
}
