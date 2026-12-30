import { expect, test } from "vitest";
import type { z } from "zod";

import { sourceTypes } from "@/config/settings";
import { possibleVariants, variants } from "@/domain/explanations";

import { breakdownSchema, explanationSchema, guidedSchema, hashSource, walkthroughSchema } from "./explanation";

const screen = (change: object = {}) => ({ title: "Title", text: "Text", ...change });
const problems = (body: object, schema: z.ZodType = walkthroughSchema) =>
  schema.safeParse(body).error?.issues.map((i) => `${i.path.join(".")}: ${i.message}`) ?? [];
const node = (id: string, col: number) => ({ id, label: id, note: "", kind: "compute", row: 0, col });
const diagrams = { parts: { title: "Parts", nodes: [node("a", 0), node("b", 1)], edges: [{ from: "a", to: "b" }], groups: [] } };

test("a screen can show a diagram and highlight its boxes", () => {
  expect(problems({ diagrams, screens: [screen(), screen({ diagram: "parts", focus: ["a", "b"] }), screen()] })).toEqual([]);
});

test("a screen names only what exists, and has one picture", () => {
  const two = [{ label: "A", note: "" }, { label: "B", note: "" }];
  expect(
    problems({
      diagrams,
      screens: [screen({ diagram: "nope" }), screen({ diagram: "parts", focus: ["c"] }), screen({ focus: ["a"] })],
    }),
  ).toEqual([
    'screens.0.diagram: diagram "nope" does not exist',
    'screens.1.focus: box "c" does not exist',
    'screens.2.focus: box "a" does not exist',
  ]);
  expect(problems({ screens: [screen({ stack: two, timeline: two }), screen(), screen()] })[0]).toContain("use only one of");
});

test("a walkthrough has at least three screens, in plain text", () => {
  expect(problems({ screens: [screen(), screen()] })).toHaveLength(1);
  expect(problems({ screens: [screen(), screen({ text: "Use **bold**" }), screen()] })[0]).toContain("without Markdown");
});

const line = (count: number) => ({
  title: "Line",
  nodes: Array.from({ length: count }, (_, i) => node(`n${i}`, i)),
  edges: [{ from: "n0", to: "n1" }],
  groups: [] as object[],
});
const flowStep = { from: "n0", to: "n1", text: "Asks" };
const breakdown = (change: object = {}) => ({
  arch: line(4),
  deploy: { ...line(3), groups: [{ label: "Zone", nodes: ["n0"] }] },
  flow: [flowStep, { from: "n1", to: "n1", text: "Checks" }, { from: "n1", to: "n3", text: "Stores" }],
  explanation: [{ title: "Why", text: "Because" }, { title: "Trade-off", text: "- Speed\n- Cost" }],
  ...change,
});
const breakdownProblems = (change?: object) => problems(breakdown(change), breakdownSchema);

test("a breakdown has two diagrams, a flow and an explanation", () => {
  expect(breakdownProblems()).toEqual([]);
});

test("the flow of a breakdown names only boxes of its architecture", () => {
  expect(breakdownProblems({ flow: [flowStep, { ...flowStep, to: "cache" }, { ...flowStep, from: "cdn", to: "cdn" }] })).toEqual([
    'flow.1: box "cache" does not exist',
    'flow.2: box "cdn" does not exist',
  ]);
  expect(breakdownProblems({ arch: { ...line(4), edges: [{ from: "n0", to: "cache" }] } })).toEqual(['arch.edges.0: box "cache" does not exist']);
});

test("the parts of a breakdown have a useful size", () => {
  expect(breakdownProblems({ arch: line(3), flow: [flowStep, flowStep, flowStep] })).toEqual(["arch.nodes: must have 4 to 11 boxes"]);
  expect(breakdownProblems({ arch: line(12) })).toEqual(["arch.nodes: must have 4 to 11 boxes"]);
  expect(breakdownProblems({ deploy: { ...line(2), groups: [{ label: "Zone", nodes: ["n0"] }] } })).toEqual(["deploy.nodes: must have 3 to 11 boxes"]);
  expect(breakdownProblems({ deploy: line(3) })).toEqual(["deploy.groups: must have at least one group, such as a zone or a region"]);
  expect(breakdownProblems({ flow: [flowStep, flowStep] })).toEqual([expect.stringMatching(/^flow: .*>=3 items/)]);
  expect(breakdownProblems({ explanation: [{ title: "Why", text: "Because" }] })).toEqual([expect.stringMatching(/^explanation: .*>=2 items/)]);
  expect(breakdownProblems({ simpleArch: line(4) })).toEqual([expect.stringContaining('"simpleArch"')]);
});

const phase = (change: object = {}) => ({
  prompt: "Ask",
  hints: ["Nudge"],
  answer: "Answer",
  points: [{ text: "One", level: "mid" }, { text: "Two", level: "senior" }, { text: "Three", level: "staff" }],
  ...change,
});
const guided = (change: object = {}) => ({ title: "Shop", phases: { requirements: phase(), data: phase(), interfaces: phase(), design: phase({ diagram: line(3) }), deep: phase(), ...change } });
const guidedProblems = (change?: object) => problems(guided(change), guidedSchema);

test("a guided practice has five phases, or four without interfaces", () => {
  expect(guidedProblems()).toEqual([]);
  expect(guidedProblems({ interfaces: undefined })).toEqual([]);
  expect(guidedProblems({ deep: undefined })).toEqual([expect.stringMatching(/^phases.deep: /)]);
  expect(guidedProblems({ testing: phase() })).toEqual([expect.stringContaining('"testing"')]);
});

test("no phase is empty, and its picture is whole", () => {
  expect(guidedProblems({ data: phase({ prompt: " " }) })).toEqual(["phases.data.prompt: must not be empty"]);
  expect(guidedProblems({ data: phase({ answer: "" }) })).toEqual(["phases.data.answer: must not be empty"]);
  expect(guidedProblems({ data: phase({ hints: [] }) })).toEqual([expect.stringMatching(/^phases.data.hints: /)]);
  expect(guidedProblems({ data: phase({ points: [{ text: "One", level: "mid" }] }) })).toEqual([expect.stringMatching(/^phases.data.points: /)]);
  expect(guidedProblems({ data: phase({ points: [{ text: "One", level: "junior" }, { text: "Two", level: "mid" }] }) })).toEqual([expect.stringMatching(/^phases.data.points.0.level: /)]);
  expect(guidedProblems({ design: phase({ diagram: { ...line(3), edges: [{ from: "n0", to: "cache" }] } }) })).toEqual(['phases.design.diagram.edges.0: box "cache" does not exist']);
});

test("a guided practice has a title that fits a phone", () => {
  expect(problems({ ...guided(), title: "x".repeat(41) }, guidedSchema)).toEqual([expect.stringMatching(/^title: /)]);
});

test("a guided practice has something for every level", () => {
  const points = [{ text: "One", level: "mid" }, { text: "Two", level: "senior" }];
  const all = Object.fromEntries(["requirements", "data", "interfaces", "design", "deep"].map((id) => [id, phase({ points })]));
  expect(guidedProblems(all)).toEqual([expect.stringContaining('no point has the level "staff"')]);
});

test("each type has its own variants", () => {
  const item = { id: "x", sourceHash: "h" };
  const isValid = (type: string, variant: string, body: object) => explanationSchema.safeParse({ ...item, type, variant, body }).success;
  const walkthrough = { screens: [screen(), screen(), screen()] };
  const steps = { steps: [{ title: "T", simple: "S", details: "D" }] };
  expect(isValid("question", "simple", { text: "Simple" })).toBe(true);
  expect(isValid("tutorial", "walkthrough", walkthrough)).toBe(true);
  expect(isValid("design", "steps", steps)).toBe(true);
  expect(isValid("question", "breakdown", breakdown())).toBe(true);
  expect(isValid("design", "breakdown", breakdown())).toBe(false);
  expect(isValid("question", "guided", guided())).toBe(true);
  expect(isValid("tutorial", "guided", guided())).toBe(false);
  expect(isValid("tutorial", "simple", { text: "Simple" })).toBe(false);
  expect(isValid("code", "walkthrough", walkthrough)).toBe(false);
  expect(isValid("question", "steps", steps)).toBe(false);
});

test("the hash follows the content, not the order of its keys", () => {
  expect(hashSource({ a: 1, b: { c: [1, 2], d: 3 } })).toBe(hashSource({ b: { d: 3, c: [1, 2] }, a: 1 }));
  expect(hashSource({ a: [1, 2] })).not.toBe(hashSource({ a: [2, 1] }));
  expect(hashSource({ a: 1, b: undefined })).toBe(hashSource({ a: 1 }));
});

test("what can be saved for a type is what readers can be shown", () => {
  const screens = [screen(), screen(), screen()];
  const steps = [{ title: "Title", simple: "Text", details: "Text" }];
  const bodies = { simple: { text: "Text" }, walkthrough: { screens }, steps: { steps }, breakdown: breakdown(), guided: guided() };
  for (const type of sourceTypes)
    for (const variant of variants) {
      const { success } = explanationSchema.safeParse({ type, id: "x", variant, sourceHash: "x", body: bodies[variant] });
      expect([type, variant, success]).toEqual([type, variant, possibleVariants[type].includes(variant)]);
    }
});
