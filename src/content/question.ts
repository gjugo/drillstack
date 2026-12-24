import { createHash } from "node:crypto";

import { z } from "zod";

import { code, duplicates, link, text, topicId, tutorialId } from "./common";

const shared = {
  answer: text, // the model answer of an open prompt
  code: code.optional(), // shown with the question
  about: text.optional(),
  example: code.optional(),
  doc: link.optional(),
};

const normalise = (value: string) => value.trim().replace(/\s+/g, " ");

export const choiceBodySchema = z
  .strictObject({ ...shared, wrong: z.array(text).length(3), why: text })
  .superRefine(({ answer, wrong }, ctx) => {
    const options = wrong.map(normalise);
    if (duplicates(options).length)
      ctx.addIssue({ code: "custom", path: ["wrong"], message: "wrong options must be different" });
    if (options.includes(normalise(answer)))
      ctx.addIssue({ code: "custom", path: ["wrong"], message: "a wrong option equals the answer" });
  });

export const openBodySchema = z.strictObject({
  ...shared,
  why: text.optional(),
  rubric: z.array(text).min(1),
});

export type ChoiceBody = z.infer<typeof choiceBodySchema>;
export type OpenBody = z.infer<typeof openBodySchema>;
export type QuestionBody = ChoiceBody | OpenBody;

export const questionTypes = ["choice", "open"] as const;

const item = {
  id: text,
  topicId,
  trackId: text,
  tutorialId: tutorialId.nullable().default(null), // the tutorial that has the answer
  tag: text,
  level: z.int().min(1).max(3),
  prompt: text,
};

export const questionSchema = z.discriminatedUnion("type", [
  z.strictObject({ ...item, type: z.literal("choice"), body: choiceBodySchema }),
  z.strictObject({ ...item, type: z.literal("open"), body: openBodySchema }),
]);

/** Finds repeats that differ only in case, spacing or closing punctuation. */
export function promptHash(prompt: string, code = "") {
  const plain = normalise(prompt).toLowerCase().replace(/[\s.?!:]+$/, "");
  return createHash("sha256")
    .update(`${plain}\n${normalise(code)}`)
    .digest("hex");
}

/** A checked question as it is stored. */
export function parseQuestion(raw: unknown) {
  const question = questionSchema.parse(raw);
  return { ...question, promptHash: promptHash(question.prompt, question.body.code) };
}

export type StoredQuestion = ReturnType<typeof parseQuestion>;
