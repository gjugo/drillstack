/** A made-up system: a shop that brews tea. */
export const doc = { title: "Kettle docs", url: "https://example.com/kettle" };

const node = (id: string, label: string, note = "") => ({ id, label, note, kind: "compute" as const, row: 0, col: 0 });
export const arch = {
  title: "Tea shop",
  nodes: [node("n1", "API", "takes orders"), node("n2", "Queue"), node("n3", "Brewer")],
  edges: [
    { from: "n1", to: "n2", label: "publishes job", style: "async" as const },
    { from: "n2", to: "n3" },
  ],
  groups: [{ label: "Zone A", nodes: ["n1", "n2"] }],
};
