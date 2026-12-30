import type { SourceType } from "@/config/settings";

/**
 * `simple`: the answer in simple words. `walkthrough`: screen by screen.
 * `steps`: two more texts for each step of a lesson. `breakdown`: the model
 * answer of an open design question in four parts. `guided`: the same question
 * in the phases of an interview, to practise it.
 */
export const variants = ["simple", "walkthrough", "steps", "breakdown", "guided"] as const;
export type Variant = (typeof variants)[number];

/** Its questions are design questions, whatever their type is. */
const designTrack = "design";
const hard = 3;

/** What an item of this type can have at all. */
export const possibleVariants: Record<SourceType, readonly Variant[]> = {
  question: ["simple", "walkthrough", "breakdown", "guided"],
  tutorial: ["walkthrough"],
  code: ["steps"],
  design: ["steps"],
};

/** A question can move to another track and keep its version, and with it texts that it should not show any more. */
export const isOpenDesign = ({ type, trackId }: { type: "choice" | "open"; trackId: string }) => type === "open" && trackId === designTrack;

/** What is written for a question. The easier ones explain themselves with their reason, background and example. */
export function questionVariants({ type, trackId, level }: { type: "choice" | "open"; trackId: string; level: number }): readonly Variant[] {
  if (isOpenDesign({ type, trackId })) return possibleVariants.question;
  if (type === "open" || trackId === designTrack) return ["simple", "walkthrough"];
  return level === hard ? ["walkthrough"] : [];
}

/** Only for open design questions. */
export const designVariants: readonly Variant[] = ["breakdown", "guided"];
