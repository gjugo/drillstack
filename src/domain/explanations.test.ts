import { expect, test } from "vitest";

import { questionVariants } from "./explanations";

const variantsOf = (type: "choice" | "open", trackId: string, level: number) => questionVariants({ type, trackId, level });

test("open and design questions get simple words and a walkthrough", () => {
  expect(variantsOf("open", "java", 2)).toEqual(["simple", "walkthrough"]);
  expect(variantsOf("choice", "design", 1)).toEqual(["simple", "walkthrough"]);
});

test("only an open design question also gets its answer in four parts and a guided practice", () => {
  expect(variantsOf("open", "design", 1)).toEqual(["simple", "walkthrough", "breakdown", "guided"]);
  expect(variantsOf("open", "design", 3)).toEqual(["simple", "walkthrough", "breakdown", "guided"]);
});

test("other questions get a walkthrough only when they are hard", () => {
  expect(variantsOf("choice", "java", 3)).toEqual(["walkthrough"]);
  expect(variantsOf("choice", "java", 2)).toEqual([]);
  expect(variantsOf("choice", "java", 1)).toEqual([]);
});
