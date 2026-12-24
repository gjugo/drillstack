import { expect, test } from "vitest";

import { similarity } from "./similarity";

test("counts shared words, not fillers, case or punctuation", () => {
  expect(similarity("What does a record give you?", "RECORD: give!")).toBe(1);
  expect(similarity("What is a record?", "What is a stream?")).toBe(0);
  expect(similarity("record equals", "record hash")).toBeCloseTo(1 / 3);
  expect(similarity("", "the")).toBe(0);
});
