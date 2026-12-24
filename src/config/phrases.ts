import type { SectionId } from "./sections";

/** Short phrases that fit the moment, from the old app. */
export const phrases = {
  right: [
    "Nailed it!",
    "Compiles on the first try. 😎",
    "Are you sure you need this app?",
    "Your brain just returned 200 OK.",
    "That was suspiciously easy for you.",
    "Zero bugs found in that answer.",
    "Someone read the docs. 👀",
    "Smooth. No rollback needed.",
    "LGTM. Merged straight to main.",
    "Cache hit!",
    "You make it look like a junior question.",
    "Even the interviewer is nodding.",
  ],
  hard: [
    "You have outdone yourself!",
    "That one makes seniors sweat.",
    "Okay, now you’re just showing off. 😏",
    "Hard question, meet your match.",
    "Put that on your CV.",
    "The interviewer needs a new question.",
    "Architect energy detected. ⚡",
  ],
  comeback: [
    "You finally get it! 😉",
    "Bug fixed. Regression test passed.",
    "Revenge is sweet.",
    "See? It just needed a retry.",
    "Eventually consistent, and correct.",
    "Same question, new you.",
  ],
  wrong: [
    "Not today. It’ll be back tomorrow. 😉",
    "That’s a feature, not a bug.",
    "404: answer not found. Yet.",
    "Good thing this isn’t production.",
    "Now you’ll never forget it.",
    "Even linked lists lose a pointer sometimes.",
    "Works on my machine… no, wait.",
    "Plot twist! Read on.",
  ],
  tutorial: [
    "Knowledge deployed to production. 🚀",
    "New neurons, no downtime.",
    "Your brain just got a minor release.",
  ],
  review: [
    "Memory refreshed. No garbage collected.",
    "Spaced repetition: 1, forgetting: 0.",
    "Your brain cache is warm. 🔥",
  ],
  mix: ["Interview mode: fully armed.", "Bring on the whiteboard!", "Random questions, solid answers."],
  code: ["Ship it! 🚢", "Clean code, happy reviewer.", "It works, and you even know why."],
  design: ["Boxes and arrows, mastered.", "It scales. So do you. 📈", "Somewhere a load balancer is smiling."],
  fullDay: [
    "You have outdone yourself today!",
    "All five! Now go and touch some grass. 🌱",
    "Full marks. The couch is officially yours.",
    "Tests green, coverage 100 %. 💚",
  ],
} satisfies Record<SectionId | "right" | "hard" | "comeback" | "wrong" | "fullDay", string[]>;

export type PhraseKind = keyof typeof phrases;

/** Right answers in a row that deserve a word. */
export const combos: Record<number, string> = {
  3: "Three in a row!",
  5: "Five in a row! On fire!",
  7: "Seven in a row!",
  10: "Ten in a row! Unstoppable!",
  15: "Fifteen in a row! Wow!",
};
