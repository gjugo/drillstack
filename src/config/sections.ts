/** The five parts of a full day. The id is the value of `data-section`. */
export const sections = [
  { id: "review", title: "Daily review", href: "/review", finished: "Daily review done" },
  { id: "tutorial", title: "Tutorials", href: "/tutorials", finished: "Tutorial read" },
  { id: "mix", title: "Mixed practice", href: "/mix", finished: "Mixed practice done" },
  { id: "code", title: "Practical coding", href: "/coding", finished: "Coding example done" },
  { id: "design", title: "System design", href: "/design", finished: "System design done" },
] as const;

export type SectionId = (typeof sections)[number]["id"];
