import type { Diagram as DiagramData } from "@/content/lesson";

import { layoutDiagram } from "./layout";

type Kind = DiagramData["nodes"][number]["kind"];

const kindColors: Record<Kind, string> = {
  client: "fill-foreground",
  edge: "fill-review",
  compute: "fill-tutorial",
  data: "fill-success",
  msg: "fill-code",
  ai: "fill-mix",
  ops: "fill-muted-foreground",
  ext: "fill-design",
};

const cut = (text: string, length: number) => (text.length > length ? `${text.slice(0, length - 1)}…` : text);

/** An arrow head at the end of the last stretch. */
function arrow([x1, y1]: number[], [x2, y2]: number[]) {
  const [dx, dy] = [Math.sign(Math.round(x2 - x1)), Math.sign(Math.round(y2 - y1))];
  return dx
    ? `${x2},${y2} ${x2 - dx * 10},${y2 - 5} ${x2 - dx * 10},${y2 + 5}`
    : `${x2},${y2} ${x2 - 5},${y2 - dy * 10} ${x2 + 5},${y2 - dy * 10}`;
}

/** Boxes and arrows with a numbered legend. `focus` highlights some of the boxes. */
export function Diagram({ diagram, focus = [] }: { diagram: DiagramData; focus?: string[] }) {
  const { width, height, frames, lines, boxes } = layoutDiagram(diagram);
  const inFocus = (...ids: string[]) => focus.length < 2 || ids.every((id) => focus.includes(id));
  const faded = (isLit: boolean) => (isLit ? undefined : "opacity-25");
  const name = (id: string) => diagram.nodes.find((n) => n.id === id)!.label;
  const legend = lines.filter((l) => l.badge && inFocus(l.from, l.to));
  return (
    <figure className="flex flex-col gap-3" data-no-read>
      <div tabIndex={0} className="overflow-x-auto rounded-lg border bg-background">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          className="mx-auto block max-w-none"
          role="img"
          aria-label={`${diagram.title}: ${diagram.edges
            .map((e) => `${name(e.from)} to ${name(e.to)}${e.label ? `, ${e.label}` : ""}`)
            .join("; ")}`}
        >
          {frames.map((f, i) => (
            <rect key={i} x={f.x} y={f.y} width={f.width} height={f.height} rx={8} className="fill-muted/40 stroke-border" strokeDasharray="4 3" />
          ))}
          {lines.map(({ from, to, isAsync, points }, i) => {
            const end = points.at(-1)!;
            return (
              <g key={i} className={faded(inFocus(from, to))}>
                <polyline
                  points={points.map((p) => p.join(",")).join(" ")}
                  className="fill-none stroke-muted-foreground"
                  strokeWidth={1.5}
                  strokeDasharray={isAsync ? "5 4" : undefined}
                />
                <polygon points={arrow(points.at(-2)!, end)} className="fill-muted-foreground" />
              </g>
            );
          })}
          {frames.map((f, i) => (
            <text key={i} x={f.x + 9} y={f.y + 13} className="fill-muted-foreground text-[11px]">
              {f.label}
            </text>
          ))}
          {boxes.map((b) => (
            <g key={b.id} className={faded(inFocus(b.id))}>
              <title>{b.note ? `${b.label}: ${b.note}` : b.label}</title>
              <rect x={b.x} y={b.y} width={b.width} height={b.height} rx={7} className="fill-card stroke-border" />
              <rect x={b.x} y={b.y} width={6} height={b.height} rx={3} className={kindColors[b.kind]} />
              <text x={b.x + 16} y={b.y + (b.note ? 25 : 34)} className="fill-foreground text-[14px] font-medium">
                {cut(b.label, 19)}
              </text>
              {b.note && (
                <text x={b.x + 16} y={b.y + 44} className="fill-muted-foreground text-[11px]">
                  {cut(b.note, 26)}
                </text>
              )}
            </g>
          ))}
          {lines.map(
            ({ from, to, badge }) =>
              badge && (
                <g key={badge.number} className={faded(inFocus(from, to))}>
                  <circle cx={badge.at[0]} cy={badge.at[1]} r={10} className="fill-section" />
                  <text x={badge.at[0]} y={badge.at[1] + 4} textAnchor="middle" className="fill-section-foreground text-[11px] font-semibold">
                    {badge.number}
                  </text>
                </g>
              ),
          )}
        </svg>
      </div>
      <figcaption className="flex flex-col gap-2 text-sm">
        <span className="text-muted-foreground sm:hidden">Swipe the diagram sideways to see all of it.</span>
        <ol className="flex flex-col gap-1">
          {legend.map(({ badge, label, isAsync }) => (
            <li key={badge!.number} className="flex gap-2">
              <span className="w-6 shrink-0 text-right font-semibold text-section tabular-nums">{badge!.number}</span>
              <span>
                {label}
                {isAsync && <span className="text-muted-foreground"> (in the background)</span>}
              </span>
            </li>
          ))}
        </ol>
      </figcaption>
    </figure>
  );
}
