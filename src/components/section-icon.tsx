import { BookOpen, Check, CodeXml, Network, Shuffle, type LucideIcon } from "lucide-react";

import type { SectionId } from "@/config/sections";

export const sectionIcons: Record<SectionId, LucideIcon> = {
  review: Check,
  tutorial: BookOpen,
  mix: Shuffle,
  code: CodeXml,
  design: Network,
};
