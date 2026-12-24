import { monthOf, weekOf } from "./day";

export const boardPeriods = ["week", "month", "all"] as const;
export type BoardPeriod = (typeof boardPeriods)[number];

/** When a period began. In UTC, so that it is the same moment for everybody. */
export function periodStart(period: BoardPeriod, now = new Date()) {
  if (period === "all") return null;
  const today = now.toISOString().slice(0, 10);
  return new Date(`${period === "week" ? weekOf(today)[0] : `${monthOf(today)}-01`}T00:00:00Z`);
}

/** Nobody reads a question and its options faster than this, in milliseconds. */
export const minAnswerTime = 1000;
/** Far more new questions in 24 hours than somebody who learns would answer. */
export const maxRankedPerDay = 100;

/** Simple checks against scripts. What fails them still earns personal points. */
export const isPlausible = ({ shownAt, answeredAt, rankedToday }: { shownAt: Date | null; answeredAt: Date; rankedToday: number }) =>
  shownAt !== null && answeredAt.getTime() - shownAt.getTime() >= minAnswerTime && rankedToday < maxRankedPerDay;

export const nicknameRule =
  "A nickname has 3 to 20 letters (A to Z, also with accents) or digits. Single spaces, dots, hyphens and underscores may stand between them.";

/** A to Z, and common letters that are not one of these with an accent. "Ð" is left out, because it looks like "Đ". */
const letters = "A-Za-zÆæØøŒœßÞþĐđŁł";
const wordsWithoutAccents = new RegExp(`^[${letters}\\d]+([ ._-][${letters}\\d]+)*$`);
const accent = /\p{M}/gu;

/**
 * The nickname as it is saved, or null if it is not allowed. Other letters can
 * look the same, even Latin ones: "ɡ" (U+0261) is not a "g".
 */
export function parseNickname(typed: string) {
  const name = typed.normalize("NFKC").trim();
  const bare = name.normalize("NFD").replace(accent, "");
  // An accent that is still a character of its own belongs to no real letter.
  const isAllowed = name.length >= 3 && name.length <= 20 && name.search(accent) < 0 && wordsWithoutAccents.test(bare);
  return isAllowed ? name : null;
}
