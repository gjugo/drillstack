import type { Diagram } from "@/content/lesson";

type Node = Diagram["nodes"][number];
type Point = [x: number, y: number];
type Side = "L" | "R" | "T" | "B";

const box = { width: 166, height: 58 };
const gapX = 48;
const gapY = 46;
const paddingX = 28;
const labelHeight = 20;
const groupInset = 6;

/**
 * Places the boxes on their grid and routes the lines through the gaps between
 * them. Each labelled line gets a number, so that a legend can explain it.
 */
export function layoutDiagram({ nodes, edges, groups }: Diagram) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const rows = Math.max(...nodes.map((n) => n.row)) + 1;
  const columns = Math.max(...nodes.map((n) => n.col)) + 1;
  const used = new Set(nodes.map((n) => `${n.col},${n.row}`));

  const frames = framesOf(groups, byId, nodes);
  const spaceAbove = (row: number) => Math.max(0, ...frames.filter((f) => f.row1 === row).map((f) => f.depth * labelHeight));
  const spaceBelow = (row: number) => Math.max(0, ...frames.filter((f) => f.row2 === row).map((f) => f.depth * 7));

  const tops: number[] = [];
  let y = 10;
  for (let row = 0; row < rows; row++) {
    y += (row ? gapY : 0) + spaceAbove(row);
    tops.push(y);
    y += box.height + spaceBelow(row);
  }
  const height = y + 12;
  const width = paddingX * 2 + box.width * columns + gapX * (columns - 1);
  const left = (col: number) => paddingX + col * (box.width + gapX);
  const centerX = (n: Node) => left(n.col) + box.width / 2;
  const centerY = (n: Node) => tops[n.row] + box.height / 2;
  const isFree = (col: number, a: number, b: number) => {
    for (let row = Math.min(a, b) + 1; row < Math.max(a, b); row++) if (used.has(`${col},${row}`)) return false;
    return true;
  };
  /** The middle of the gap below (1) or above (-1) a row. */
  const gapBeside = (row: number, direction: number) =>
    direction > 0
      ? (tops[row] + box.height + spaceBelow(row) + (tops[row + 1] ?? height) - spaceAbove(row + 1)) / 2
      : ((tops[row - 1] ?? -box.height) + box.height + spaceBelow(row - 1) + tops[row] - spaceAbove(row)) / 2;

  // Which side each line leaves and enters. Lines on the same side are spread.
  const sides = new Map<string, { line: number; order: number }[]>();
  const lines = edges.filter((e) => e.from !== e.to).map((edge, i) => {
    const [a, b] = [byId.get(edge.from)!, byId.get(edge.to)!];
    const isBetweenFree = () => {
      const [from, to] = [Math.min(a.col, b.col), Math.max(a.col, b.col)];
      return nodes.every((n) => n.row !== a.row || n.col <= from || n.col >= to);
    };
    const shape =
      a.row === b.row ? (isBetweenFree() ? "across" : "around") : a.col === b.col && isFree(a.col, a.row, b.row) ? "down" : "bent";
    const direction = shape === "around" ? (a.row + 1 < rows ? 1 : -1) : Math.sign(b.row - a.row);
    const toRight = b.col > a.col;
    const exit: Side = shape === "across" ? (toRight ? "R" : "L") : direction > 0 ? "B" : "T";
    const entry: Side = shape === "across" ? (toRight ? "L" : "R") : shape === "around" ? exit : direction > 0 ? "T" : "B";
    for (const [node, side, other] of [[a, exit, b], [b, entry, a]] as const) {
      const key = node.id + side;
      const order = (side === "L" || side === "R" ? other.row : other.col) * 10 + i / 100;
      sides.set(key, [...(sides.get(key) ?? []), { line: i, order }]);
    }
    return { edge, a, b, shape, direction, exit, entry };
  });
  for (const list of sides.values()) list.sort((p, q) => p.order - q.order);

  const crowd = (node: Node, side: Side) => sides.get(node.id + side)!.length;
  const offset = (node: Node, side: Side, line: number) => {
    const list = sides.get(node.id + side)!;
    const step = side === "L" || side === "R" ? Math.min(18, 40 / list.length) : Math.min(34, 120 / list.length);
    return (list.findIndex((s) => s.line === line) - (list.length - 1) / 2) * step;
  };
  // Lines that share a gap get lanes of their own.
  const lanes = new Map<number, number>();
  const lane = (row: number, direction: number) => {
    const gap = direction > 0 ? row : row - 1;
    const count = lanes.get(gap) ?? 0;
    lanes.set(gap, count + 1);
    return gapBeside(row, direction) + [0, -9, 9, -17, 17][count % 5];
  };

  function route({ a, b, shape, direction, exit, entry }: (typeof lines)[number], i: number): Point[] {
    if (shape === "across") {
      const y = centerY(a) + (crowd(a, exit) >= crowd(b, entry) ? offset(a, exit, i) : offset(b, entry, i));
      return [
        [exit === "R" ? left(a.col) + box.width : left(a.col), y],
        [entry === "L" ? left(b.col) : left(b.col) + box.width, y],
      ];
    }
    const [x1, x2] = [centerX(a) + offset(a, exit, i), centerX(b) + offset(b, entry, i)];
    const y1 = exit === "B" ? tops[a.row] + box.height : tops[a.row];
    const y2 = entry === "T" ? tops[b.row] : tops[b.row] + box.height;
    if (shape === "down") {
      const x = crowd(a, exit) >= crowd(b, entry) ? x1 : x2;
      return [[x, y1], [x, y2]];
    }
    const isNear = shape === "around" || Math.abs(a.row - b.row) === 1;
    if (isNear || isFree(b.col, a.row, b.row)) {
      const turn = lane(a.row, direction);
      return [[x1, y1], [x1, turn], [x2, turn], [x2, y2]];
    }
    if (isFree(a.col, a.row, b.row)) {
      const turn = lane(b.row, -direction);
      return [[x1, y1], [x1, turn], [x2, turn], [x2, y2]];
    }
    // Both columns are blocked, so it goes between two columns.
    const [turn1, turn2] = [lane(a.row, direction), lane(b.row, -direction)];
    const channel = left(Math.max(1, a.col, b.col)) - gapX / 2 + ((i % 3) - 1) * 8;
    return [[x1, y1], [x1, turn1], [channel, turn1], [channel, turn2], [x2, turn2], [x2, y2]];
  }

  const frameBoxes = frames
    .toSorted((f, g) => g.depth - f.depth)
    .map((f) => {
      const inset = groupInset + f.depth * groupInset;
      const above = f.depth * labelHeight - 2;
      return {
        label: f.label,
        x: left(f.col1) - inset,
        y: tops[f.row1] - above,
        width: left(f.col2) + box.width - left(f.col1) + 2 * inset,
        height: tops[f.row2] + box.height - tops[f.row1] + above + f.depth * 7,
      };
    });

  const badges: Point[] = [];
  let number = 0;
  const routed = lines.map((line, i) => {
    const points = route(line, i).filter(
      (p, j, all) => !j || Math.abs(p[0] - all[j - 1][0]) + Math.abs(p[1] - all[j - 1][1]) > 0.5,
    );
    const { from, to, label, style } = line.edge;
    const badge = label ? { number: ++number, at: placeBadge(points, badges, frameBoxes) } : undefined;
    if (badge) badges.push(badge.at);
    return { from, to, label, isAsync: style === "async", points, badge };
  });

  return {
    width,
    height,
    frames: frameBoxes,
    lines: routed,
    boxes: nodes.map((n) => ({ ...n, x: left(n.col), y: tops[n.row], ...box })),
  };
}

/** Groups as rectangles on the grid. A group that would enclose a stranger is left out. */
function framesOf(groups: Diagram["groups"], byId: Map<string, Node>, nodes: Node[]) {
  const frames = groups.flatMap(({ label, nodes: ids }) => {
    const members = ids.map((id) => byId.get(id)!);
    const [cols, rows] = [members.map((n) => n.col), members.map((n) => n.row)];
    const area = { col1: Math.min(...cols), col2: Math.max(...cols), row1: Math.min(...rows), row2: Math.max(...rows) };
    const isInside = (n: Node) => n.col >= area.col1 && n.col <= area.col2 && n.row >= area.row1 && n.row <= area.row2;
    return nodes.some((n) => isInside(n) && !ids.includes(n.id)) ? [] : [{ label, ids: new Set(ids), ...area }];
  });
  type Frame = (typeof frames)[number];
  /** 1 for a group without others inside, one more for each level around it. */
  const depth = (frame: Frame): number =>
    1 + Math.max(0, ...frames.filter((f) => f.ids.size < frame.ids.size && f.ids.isSubsetOf(frame.ids)).map(depth));
  return frames.map((f) => ({ ...f, depth: depth(f) }));
}

/** The best free spot for a number: long stretches, away from other numbers and group names. */
function placeBadge(points: Point[], taken: Point[], frames: { x: number; y: number; label: string }[]): Point {
  const spots = points.slice(1).flatMap((end, i) => {
    const start = points[i];
    const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    if (length <= 20) return [];
    return [0.5, 0.35, 0.65, 0.2, 0.8].map((t) => {
      const at: Point = [start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t];
      const hidesName = frames.some(
        (f) => at[0] > f.x - 3 && at[0] < f.x + f.label.length * 6.6 + 21 && at[1] > f.y - 10 && at[1] < f.y + 26,
      );
      return { at, score: length - Math.abs(t - 0.5) * 60 - (hidesName ? 400 : 0) };
    });
  });
  spots.sort((a, b) => b.score - a.score);
  const isApart = (at: Point) => taken.every((t) => Math.hypot(t[0] - at[0], t[1] - at[1]) > 23);
  return (spots.find((s) => isApart(s.at)) ?? spots[0])?.at ?? points[0];
}
