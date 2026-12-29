import type { Breakdown } from "@/content/explanation";

import { Stages } from "./stages";

/** The main path through the boxes of the architecture, step by step. */
export function Flow({ breakdown: { arch, flow } }: { breakdown: Pick<Breakdown, "arch" | "flow"> }) {
  const nameOf = (id: string) => arch.nodes.find((node) => node.id === id)!.label;
  return <Stages isTimeline items={flow.map(({ from, to, text }) => ({ label: from === to ? nameOf(from) : `${nameOf(from)} → ${nameOf(to)}`, note: text }))} />;
}
