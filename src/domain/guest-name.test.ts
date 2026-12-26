import { expect, test } from "vitest";

import { guestName } from "./guest-name";

test("a guest gets a mood, a thing and a number of two digits", () => {
  expect(guestName(() => 0)).toBe("Brave Backlog 10");
  expect(guestName(() => 0.999999)).toBe("Zesty Webhook 99");
  for (let i = 0; i < 200; i++) expect(guestName()).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+ \d\d$/);
});
