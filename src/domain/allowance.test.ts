import { expect, test } from "vitest";

import { allowance } from "./allowance";

const today = "2026-12-26";
const [old, fresh] = [{ id: "a", doneOn: "2026-12-25" }, { id: "b", doneOn: today }];

test("a guest opens the next item and finished ones", () => {
  const { isUsedUp, next, isOpen } = allowance({ isGuest: true, history: [old], today, next: "b" });
  expect({ isUsedUp, next }).toEqual({ isUsedUp: false, next: "b" });
  expect(["a", "b", "c"].map(isOpen)).toEqual([true, true, false]);
});

test("after today's item there is no next one for a guest", () => {
  const { isUsedUp, next, isOpen } = allowance({ isGuest: true, history: [old, fresh], today, next: "c" });
  expect({ isUsedUp, next }).toEqual({ isUsedUp: true, next: undefined });
  expect(["a", "b", "c"].map(isOpen)).toEqual([true, true, false]);
});

test("an account has no limit", () => {
  const { isUsedUp, next, isOpen } = allowance({ isGuest: false, history: [fresh], today, next: "c" });
  expect({ isUsedUp, next }).toEqual({ isUsedUp: false, next: "c" });
  expect(isOpen("z")).toBe(true);
});
