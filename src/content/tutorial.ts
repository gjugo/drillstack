import { z } from "zod";

import { code, link, term, text, tutorialId } from "./common";

export const tutorialBodySchema = z.strictObject({
  intro: text,
  problem: text,
  how: text,
  concepts: z.array(term).min(1),
  example: code,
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

/** The id of the first part is the topic id. */
export const makeTutorialId = (topicId: string, part: number) => (part > 1 ? `${topicId}-p${part}` : topicId);

export type TutorialBody = z.infer<typeof tutorialBodySchema>;
