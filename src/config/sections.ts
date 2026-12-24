/** The five parts of a full day. The id is the value of `data-section`. */
export const sections = [
  { id: "review", title: "Daily review" },
  { id: "tutorial", title: "Tutorials" },
  { id: "mix", title: "Mixed practice" },
  { id: "code", title: "Practical coding" },
  { id: "design", title: "System design" },
] as const;

export type SectionId = (typeof sections)[number]["id"];
