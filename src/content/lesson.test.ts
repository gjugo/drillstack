import { readFileSync } from "node:fs";

import { expect, test } from "vitest";

import { diagramSchema, tableModelSchema } from "./lesson";

const design = () => JSON.parse(readFileSync("seed/arch/aws-01.json", "utf8"));
const messages = (result: { error?: { issues: { message: string }[] } }) =>
  result.error?.issues.map((issue) => issue.message);

test("a diagram may only connect boxes that exist, one per cell", () => {
  const { arch } = design().diagrams;
  expect(diagramSchema.safeParse(arch).success).toBe(true);

  arch.edges[0].to = "nowhere";
  Object.assign(arch.nodes[1], { row: arch.nodes[0].row, col: arch.nodes[0].col });
  expect(messages(diagramSchema.safeParse(arch))).toEqual([
    `two boxes share row ${arch.nodes[0].row}, column ${arch.nodes[0].col}`,
    'box "nowhere" does not exist',
  ]);
});

test("a table model may only link tables that exist", () => {
  const model = design().steps.find((step: { model?: object }) => step.model).model;
  expect(tableModelSchema.safeParse(model).success).toBe(true);
  model.links[0].from = "missing.id";
  expect(messages(tableModelSchema.safeParse(model))).toEqual(['table "missing" does not exist']);
});
