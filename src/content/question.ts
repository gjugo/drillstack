import { createHash } from "node:crypto";

import { z } from "zod";

import { duplicates, link, text } from "./common";

const shared = {
  answer: text, // the model answer of an open prompt
  code: text.optional(), // shown with the question
  about: text.optional(),
  example: text.optional(),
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

/** Finds repeats that differ only in case, spacing or closing punctuation. */
export function promptHash(prompt: string, code = "") {
  const plain = normalise(prompt).toLowerCase().replace(/[\s.?!:]+$/, "");
  return createHash("sha256")
    .update(`${plain}\n${normalise(code)}`)
    .digest("hex");
}
