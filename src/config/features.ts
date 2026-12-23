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

/** Live AI features (plan, section 6). All stay "soon" until phase 6 is done. */
export const features = {
  simplify: { label: "Simplify", icon: Sparkles, state: "soon" },
  walkthrough: { label: "Walk me through it", icon: Presentation, state: "soon" },
  ask: { label: "Ask a question", icon: MessageCircleQuestion, state: "soon" },
  explainSimply: { label: "Explain more simply", icon: WandSparkles, state: "soon" },
  moreDetails: { label: "More details", icon: ListPlus, state: "soon" },
  writeNow: { label: "Write now", icon: PenLine, state: "soon" },
} satisfies Record<string, Feature>;

export type FeatureId = keyof typeof features;
