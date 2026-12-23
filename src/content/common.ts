import { z } from "zod";

/** Text that must say something. Surrounding white space is kept as written. */
export const text = z.string().regex(/\S/, "must not be empty");

export const httpsUrl = z.url({ protocol: /^https$/, error: "must be an https link" });

export const link = z.strictObject({ title: text, url: httpsUrl });
export const notedLink = link.extend({ note: text });
export const term = z.strictObject({ term: text, text });

export const day = z.iso.date();
export const topicLevels = ["intro", "basic", "medium", "advanced"] as const;
export const topicLevel = z.enum(topicLevels);

export const topicId = z.string().regex(/^[a-z]+-\d{2,}$/, "must look like java-17");
export const tutorialId = z
  .string()
  .regex(/^[a-z]+-\d{2,}(-p[2-4])?$/, "must look like java-17 or java-17-p2");

/** Reports every value that occurs more than once. */
export function duplicates(values: string[]) {
  return [...new Set(values.filter((v, i) => values.indexOf(v) !== i))];
}
