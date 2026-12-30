import type { Mode } from "@/config/settings";

export const questionLevels = [1, 2, 3] as const;
export type QuestionLevel = (typeof questionLevels)[number];

/** For finishing the daily review, once a day. */
export const reviewBonus = 20;

const pointsPerLevel = {
  quiz: { 1: 5, 2: 10, 3: 15 },
  flash: { 1: 3, 2: 5, 3: 8 },
} satisfies Record<Mode, Record<QuestionLevel, number>>;

export function choicePoints(level: QuestionLevel, isCorrect: boolean, mode: Mode) {
  return isCorrect ? pointsPerLevel[mode][level] : 0;
}

/** Enough of a list of points for a good answer: 60 %. */
export const isSolid = (covered: number, total: number) => covered / total >= 0.6;

/** An open prompt pays 3 points per rubric point and is right from 60 %. */
export function scoreOpen(ticked: number, rubricPoints: number) {
  return { isCorrect: isSolid(ticked, rubricPoints), points: ticked * 3 };
}
