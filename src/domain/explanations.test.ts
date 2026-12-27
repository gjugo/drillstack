import { expect, test } from "vitest";

import { questionVariants } from "./explanations";

const variantsOf = (type: "choice" | "open", trackId: string, level: number) => questionVariants({ type, trackId, level });

test("open and design questions get simple words and a walkthrough", () => {
  expect(variantsOf("open", "java", 2)).toEqual(["simple", "walkthrough"]);
  expect(variantsOf("choice", "design", 1)).toEqual(["simple", "walkthrough"]);
});

test("other questions get a walkthrough only when they are hard", () => {
  expect(variantsOf("choice", "java", 3)).toEqual(["walkthrough"]);
  expect(variantsOf("choice", "java", 2)).toEqual([]);
  expect(variantsOf("choice", "java", 1)).toEqual([]);
});
