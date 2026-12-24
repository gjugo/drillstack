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

export const nicknameRule = "A nickname has 3 to 20 letters or digits. Single spaces, dots, hyphens and underscores may stand between them.";

/** The nickname as it is saved, or null if it is not allowed. Latin letters only: others can look the same. */
export function parseNickname(typed: string) {
  const name = typed.normalize("NFKC").trim();
  const isAllowed = name.length >= 3 && name.length <= 20 && /^[\p{Script=Latin}\d]+([ ._-][\p{Script=Latin}\d]+)*$/u.test(name);
  return isAllowed ? name : null;
}
