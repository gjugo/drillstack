import { existsSync } from "node:fs";

import { expect, test } from "vitest";

import { designBodySchema, type Diagram } from "@/content/lesson";
import { toLesson } from "@/services/import/artifact";

import { readContent } from "../../../scripts/read-export";
import { exampleExport } from "../../../tests/fixtures/export";

import { layoutDiagram } from "./layout";

const node = (id: string, row: number, col: number) => ({ id, label: id, note: "", kind: "compute" as const, row, col });
const grid: Diagram = {
  title: "Grid",
  nodes: [node("a", 0, 0), node("b", 0, 1), node("c", 0, 2), node("d", 1, 0), node("e", 1, 2), node("f", 2, 0), node("g", 2, 2)],
  edges: [
    { from: "a", to: "b", label: "one" },
    { from: "a", to: "c", label: "around b" },
    { from: "a", to: "f", label: "past d" },
    { from: "a", to: "g", label: "both columns blocked" },
    { from: "g", to: "c", style: "async" },
  ],
  groups: [
    { label: "Inner", nodes: ["d"] },
    { label: "Outer", nodes: ["d", "f"] },
    { label: "Would enclose b", nodes: ["a", "c"] },
  ],
};

/** No line may run through a box that it does not connect. */
function crossings(diagram: Diagram) {
  const { boxes, lines } = layoutDiagram(diagram);
  return lines.flatMap(({ from, to, points }) =>
    points.slice(1).flatMap(([x2, y2], i) => {
      const [x1, y1] = points[i];
      return boxes
        .filter((b) => Math.max(x1, x2) > b.x + 1 && Math.min(x1, x2) < b.x + b.width - 1 && Math.max(y1, y2) > b.y + 1 && Math.min(y1, y2) < b.y + b.height - 1)
        .map((b) => `${from} -> ${to} crosses ${b.id}`);
    }),
  );
}

test("lines go around boxes and stay inside the picture", () => {
  expect(crossings(grid)).toEqual([]);
  const { lines, width, height } = layoutDiagram(grid);
  for (const [x, y] of lines.flatMap((l) => l.points)) {
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(width);
    expect(y).toBeGreaterThan(0);
    expect(y).toBeLessThan(height);
  }
});

test("only labelled lines are numbered, and groups nest", () => {
  const { lines, frames } = layoutDiagram(grid);
  expect(lines.map((l) => l.badge?.number)).toEqual([1, 2, 3, 4, undefined]);
  expect(frames.map((f) => f.label)).toEqual(["Outer", "Inner"]);
  expect(frames[0].width).toBeGreaterThan(frames[1].width);
});

// The real designs are not in the repository.
const designs = (existsSync("seed/arch") ? readContent("seed") : exampleExport()).arch;
test.each(designs.filter((d) => d.name !== "plan"))("draws the diagrams of $name", ({ data }) => {
  const { diagrams } = designBodySchema.parse(toLesson("design", data).body);
  expect(crossings(diagrams.arch)).toEqual([]);
  expect(crossings(diagrams.deploy)).toEqual([]);
});
