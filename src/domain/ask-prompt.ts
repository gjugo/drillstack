import { questionLevelNames } from "@/config/labels";
import type { Breakdown } from "@/content/explanation";

import { blocks, diagramText, fenced, flowText, linkList, list, numbered, part, plain, quote } from "./ask-markdown";
import type { QuestionLevel } from "./scoring";

/** The step of a lesson that the reader is on. */
export type Step = { number: number; total: number; title: string };

/**
 * What the reader pastes into an agent of their choice: the instruction, their
 * question and what the page shows. `material` comes from one of the functions
 * for each kind of item. Nothing about the reader goes in except what they
 * wrote and answered here.
 */
export function makePrompt({ question, step, material }: { question: string; step?: Step | null; material: string }) {
  const isAsked = question.trim() !== "";
  return blocks(
    `Act as a tutor for a developer who is preparing for technical interviews. ${isAsked ? "Answer my question" : "I will ask you a question. Answer it"} using the material below. Say so when the material seems wrong or incomplete. Expect follow-up questions.`,
    "## My question",
    isAsked ? quote(question) : "I have not written it yet. Confirm that you have read the material, then wait for my question.",
    step && blocks("## Where I am", `Step ${step.number} of ${step.total}: ${step.title}`),
    "## Material",
    material,
  );
}

export type AskedQuestion = {
  type: "choice" | "open";
  trackTitle: string;
  tag: string;
  level: QuestionLevel;
  prompt: string;
  code?: string;
  options: string[] | null;
  solution: {
    answer: string;
    why?: string;
    about?: string;
    example?: string;
    doc?: { title: string; url: string };
    rubric?: string[];
    breakdown?: Breakdown;
  };
  /** Only where it is known, which is right after the answer. */
  given?: { answer: { option: number } | { knewIt: boolean } | { ticked: number[] }; notes?: string };
};

/** An answered question. The caller makes sure that it was answered. */
export function questionMaterial({ type, trackTitle, tag, level, prompt, code, options, solution, given }: AskedQuestion) {
  const { answer, why, about, example, doc, rubric, breakdown } = solution;
  return blocks(
    "This is a quiz question.",
    list([`Track: ${trackTitle}`, `Tag: ${tag}`, `Level: ${questionLevelNames[level]}`]),
    part("Question", plain(prompt), code && fenced(code)),
    options && part("Options", numbered(options)),
    part(type === "open" ? "Model answer" : "Correct answer", plain(answer), breakdown && breakdownText(breakdown)),
    given && part("What I answered", givenText(given, options, solution)),
    rubric && !given && part("What a good answer covers", list(rubric)),
    part("Explanation", why && plain(why)),
    part("Background", about && plain(about)),
    part("Example", example && fenced(example)),
    part("Official docs", doc && linkList([doc])),
  );
}

function givenText({ answer, notes }: NonNullable<AskedQuestion["given"]>, options: string[] | null, { answer: right, rubric = [] }: AskedQuestion["solution"]) {
  if ("option" in answer) {
    // Not by the score: a second answer gets the score of the first one.
    const chosen = options?.[answer.option];
    return `I chose "${chosen}". That was ${chosen === right ? "right" : "wrong"}.`;
  }
  if ("knewIt" in answer) return answer.knewIt ? "I knew the answer." : "I did not know the answer.";
  const { ticked } = answer;
  return blocks(
    notes?.trim() && blocks("My notes:", quote(notes)),
    `My answer covered ${ticked.length} of ${rubric.length} points:`,
    list(rubric.map((point, i) => `[${ticked.includes(i) ? "x" : " "}] ${point}`)),
  );
}

const breakdownText = ({ arch, deploy, flow, explanation }: Breakdown) =>
  blocks(
    `#### Architecture: ${arch.title}`,
    diagramText(arch),
    `#### Deployment: ${deploy.title}`,
    diagramText(deploy),
    "#### Flow",
    flowText(arch, flow),
    "#### Reasons",
    ...explanation.map(({ title, text }) => blocks(`**${title}**`, plain(text))),
  );
