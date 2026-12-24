import type { Level, Mode } from "./settings";

export const topicLevelNames = {
  intro: "Introduction",
  basic: "Basic",
  medium: "Medium",
  advanced: "Advanced",
} as const;

export const categoryNames: Record<string, string> = {
  ai: "AI system",
  business: "Business app",
  data: "Data and analytics",
  classic: "Classic interview design",
};

export const levelNames: Record<Level, { label: string; hint: string }> = {
  junior: { label: "Junior", hint: "Fundamentals first. Easy questions pay 5 points, medium ones 10." },
  mid: { label: "Mid-level", hint: "Everyday working knowledge. Medium questions pay 10 points." },
  senior: { label: "Senior", hint: "Trade-offs and pitfalls. Hard questions pay 15 points, medium ones 10." },
};

export const modeNames: Record<Mode, string> = { quiz: "Quiz", flash: "Flashcards" };
