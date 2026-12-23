import { z } from "zod";

import { duplicates, text, topicLevel } from "./common";

/** A track with its topics. The order of the list is the reading order. */
export const syllabusSchema = z
  .strictObject({
    track: z.string().regex(/^[a-z]+$/),
    title: text,
    topics: z
      .array(
        z.strictObject({
          n: z.int().positive(),
          title: text,
          focus: z.string(),
          level: topicLevel,
          quiz: z.array(text).default([]),
        }),
      )
      .min(1),
  })
  .superRefine(({ topics }, ctx) => {
    for (const n of duplicates(topics.map((t) => String(t.n))))
      ctx.addIssue({ code: "custom", path: ["topics"], message: `number ${n} is used twice` });
  });

export type Syllabus = z.infer<typeof syllabusSchema>;

/** The number is part of the id, with at least two digits: 'java-01'. */
export const makeTopicId = (track: string, n: number) =>
  `${track}-${String(n).padStart(2, "0")}`;
