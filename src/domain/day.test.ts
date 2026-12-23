import { expect, test } from "vitest";

import { addDays, localDay } from "./day";

test("adds days across months, years and summer time", () => {
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
  expect(addDays("2026-03-28", 2)).toBe("2026-03-30"); // clocks change on 29 March
  expect(addDays("2026-10-24", 2)).toBe("2026-10-26"); // and on 25 October
});

test("a day belongs to the time zone of the user", () => {
  const justBeforeMidnightUtc = new Date("2026-12-23T23:30:00Z");
  expect(localDay("Europe/Zagreb", justBeforeMidnightUtc)).toBe("2026-12-24");
  expect(localDay("America/New_York", justBeforeMidnightUtc)).toBe("2026-12-23");
});
