import { expect, test } from "vitest";

import { sourceTypes } from "@/config/settings";
import { possibleVariants, variants } from "@/domain/explanations";

import { explanationSchema, hashSource, walkthroughSchema } from "./explanation";

const screen = (change: object = {}) => ({ title: "Title", text: "Text", ...change });
const problems = (body: object) => walkthroughSchema.safeParse(body).error?.issues.map((i) => `${i.path.join(".")}: ${i.message}`) ?? [];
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

test("each type has its own variants", () => {
  const item = { id: "x", sourceHash: "h" };
  const isValid = (type: string, variant: string, body: object) => explanationSchema.safeParse({ ...item, type, variant, body }).success;
  const walkthrough = { screens: [screen(), screen(), screen()] };
  const steps = { steps: [{ title: "T", simple: "S", details: "D" }] };
  expect(isValid("question", "simple", { text: "Simple" })).toBe(true);
  expect(isValid("tutorial", "walkthrough", walkthrough)).toBe(true);
  expect(isValid("design", "steps", steps)).toBe(true);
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
  const bodies = { simple: { text: "Text" }, walkthrough: { screens }, steps: { steps: [{ title: "Title", simple: "Text", details: "Text" }] } };
  for (const type of sourceTypes)
    for (const variant of variants) {
      const { success } = explanationSchema.safeParse({ type, id: "x", variant, sourceHash: "x", body: bodies[variant] });
      expect([type, variant, success]).toEqual([type, variant, possibleVariants[type].includes(variant)]);
    }
});
