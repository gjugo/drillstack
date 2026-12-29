import type { SourceType } from "@/config/settings";

/**
 * `simple`: the answer in simple words. `walkthrough`: screen by screen.
 * `steps`: two more texts for each step of a lesson. `breakdown`: the model
 * answer of an open design question in four parts.
 */
export const variants = ["simple", "walkthrough", "steps", "breakdown"] as const;
export type Variant = (typeof variants)[number];

/** Its questions are design questions, whatever their type is. */
const designTrack = "design";
const hard = 3;

/** What an item of this type can have at all. */
export const possibleVariants: Record<SourceType, readonly Variant[]> = {
  question: ["simple", "walkthrough", "breakdown"],
  tutorial: ["walkthrough"],
  code: ["steps"],
  design: ["steps"],
};

/** What is written for a question. The easier ones explain themselves with their reason, background and example. */
export function questionVariants({ type, trackId, level }: { type: "choice" | "open"; trackId: string; level: number }): readonly Variant[] {
  if (type === "open" && trackId === designTrack) return ["simple", "walkthrough", "breakdown"];
  if (type === "open" || trackId === designTrack) return ["simple", "walkthrough"];
  return level === hard ? ["walkthrough"] : [];
}
