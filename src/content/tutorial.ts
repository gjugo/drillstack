import { z } from "zod";

import { link, term, text } from "./common";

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

export type TutorialBody = z.infer<typeof tutorialBodySchema>;
