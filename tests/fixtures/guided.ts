import type { Guided } from "@/content/explanation";
import type { PhaseId } from "@/domain/practice";

/** Each phase has one point per level. Its answer and points can be told apart from everything else by the word "Secret". */
const phase = (id: PhaseId) => ({
  prompt: `Ask for ${id}.`,
  hints: [`First hint for ${id}.`, `Second hint for ${id}.`],
  answer: `Secret answer for ${id}.`,
  points: (["mid", "senior", "staff"] as const).map((level) => ({ text: `Secret ${level} point for ${id}`, level })),
});

/** A made-up guided practice. */
export const guided: Guided = {
  title: "Little shop",
  phases: {
    requirements: phase("requirements"),
    data: phase("data"),
    interfaces: phase("interfaces"),
    design: {
      ...phase("design"),
      diagram: {
        title: "Secret parts",
        nodes: ["web", "api", "db"].map((id, col) => ({ id, label: `Secret ${id}`, note: "", kind: "compute" as const, row: 0, col })),
        edges: [{ from: "web", to: "api", label: "Secret line" }, { from: "api", to: "db" }],
        groups: [],
      },
    },
    deep: phase("deep"),
  },
};
