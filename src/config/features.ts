import {
  ListPlus,
  MessageCircleQuestion,
  PenLine,
  Presentation,
  Sparkles,
  WandSparkles,
  type LucideIcon,
} from "lucide-react";

export type FeatureState = "soon" | "live";

type Feature = { label: string; icon: LucideIcon; state: FeatureState };

/** Help beyond the content itself. "live" texts are written in advance (ADR 0015), and `ask` makes a prompt to paste elsewhere (ADR 0017); "soon" ones would need a live answer. */
export const features = {
  simplify: { label: "Simplify", icon: Sparkles, state: "live" },
  walkthrough: { label: "Walk me through it", icon: Presentation, state: "live" },
  ask: { label: "Ask a question", icon: MessageCircleQuestion, state: "live" },
  explainSimply: { label: "Explain more simply", icon: WandSparkles, state: "live" },
  moreDetails: { label: "More details", icon: ListPlus, state: "live" },
  writeNow: { label: "Write now", icon: PenLine, state: "soon" },
} as const satisfies Record<string, Feature>;

export type FeatureId = keyof typeof features;
/** Only these can have a "Soon" button. */
export type SoonId = { [K in FeatureId]: (typeof features)[K]["state"] extends "soon" ? K : never }[FeatureId];
export const isSoon = (id: FeatureId): id is SoonId => features[id].state === "soon";
