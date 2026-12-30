import type { Bar, PhaseId } from "@/domain/practice";

import type { Level, Mode } from "./settings";

export const topicLevelNames = {
  intro: "Introduction",
  basic: "Basic",
  medium: "Medium",
  advanced: "Advanced",
} as const;

/** How hard a quiz question is. */
export const questionLevelNames = { 1: "Easy", 2: "Medium", 3: "Hard" } as const;

export const categoryNames: Record<string, string> = {
  ai: "AI system",
  business: "Business app",
  data: "Data and analytics",
  classic: "Classic interview design",
};

export const levelNames: Record<Level, { label: string; hint: string }> = {
  junior: { label: "Junior", hint: "Fundamentals first." },
  mid: { label: "Mid-level", hint: "Everyday working knowledge." },
  senior: { label: "Senior", hint: "Trade-offs and pitfalls." },
};

export const modeNames: Record<Mode, string> = { quiz: "Quiz", flash: "Flashcards" };

export const phaseNames: Record<PhaseId, string> = {
  requirements: "Requirements and numbers",
  data: "Data",
  interfaces: "Interfaces",
  design: "High-level design",
  deep: "Deep dives",
};

/** What an interviewer expects from somebody. */
export const barNames: Record<Bar, string> = { mid: "Mid-level", senior: "Senior", staff: "Staff" };
