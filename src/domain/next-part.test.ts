import { expect, test } from "vitest";

import { nextPart, type PartState } from "./next-part";

const open: PartState = { share: 0, isReady: true };
const done: PartState = { share: 1, isReady: true };
const empty: PartState = { share: 0, isReady: false };
const day = { review: open, tutorial: open, mix: open, code: open, design: open };

test("the day begins with the review", () => {
  expect(nextPart(day)).toBe("review");
});

test("a finished part and one with nothing to do are left out", () => {
  expect(nextPart({ ...day, review: done, tutorial: empty })).toBe("mix");
});

test("a part that was started comes first", () => {
  expect(nextPart({ ...day, mix: { share: 0.4, isReady: true } })).toBe("mix");
});

test("nothing is next when all is done or empty", () => {
  expect(nextPart({ review: done, tutorial: done, mix: done, code: done, design: empty })).toBeNull();
});
