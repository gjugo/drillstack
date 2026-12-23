import { z } from "zod";

import { link, term, text, tutorialId } from "./common";

export const tutorialBodySchema = z.strictObject({
  intro: text,
  problem: text,
  how: text,
  concepts: z.array(term).min(1),
  example: text, // code
  useWhen: z.array(text).min(1),
  avoidWhen: z.array(text).min(1),
  remember: text,
  docs: z.array(link).min(1),
});

export const tutorialSchema = z.strictObject({
  id: tutorialId,
  title: text,
  minutes: z.int().positive(),
  body: tutorialBodySchema,
});

/** 'java-17-p2' is part 2 of topic 'java-17'. */
export function parseTutorialId(id: string) {
  const [topicId, part = "1"] = id.split("-p");
  return { topicId, part: Number(part) };
}

export type TutorialBody = z.infer<typeof tutorialBodySchema>;
