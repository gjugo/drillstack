import { z } from "zod";

/**
 * A terminal acts on control characters in pasted text, and characters that
 * turn the reading direction show code in another order than it runs.
 */
const printable = z
  .string()
  .regex(
    /^[^\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]*$/,
    "must not have control characters; end lines with a line feed only",
  );

/** Code and output. Surrounding white space is kept as written. */
export const code = printable.regex(/\S/, "must not be empty");

const before = String.raw`\|&?\s*(\S*/)?(env\s+)?(\S*/)?`; // a pipe, and a path to the program
const dangerous = [
  /\bsudo\b/,
  /\beval\b/,
  new RegExp(String.raw`${before}(ba|z|da|k|fi)?sh\b`), // curl ... | bash
  // Reading data is fine: curl ... | python3 -m json.tool
  new RegExp(String.raw`${before}(python[\d.]*|node|deno|bun|perl|ruby|php|osascript)(?!\S|\s+-\w*[mcepn]\b)`),
  /(\$\(|`|<\()[^)`]*\b(curl|wget)\b/, // bash -c "$(curl ...)"
];

/**
 * Readers paste these into a terminal. This catches the usual mistakes, it is
 * no sandbox: a generator that a command starts can still do anything.
 */
export const optionalCommand = printable.refine(
  (value) => !dangerous.some((pattern) => pattern.test(value)),
  "must not use sudo or eval, or run a download without saving it first",
);
export const command = optionalCommand.regex(/\S/, "must not be empty");

const markdown = [
  /```/,
  /\*\*[^\s*]([^*]*[^\s*])?\*\*/, // **bold**, but not f(**a, **b)
  /\[[^\]]+\]\(https?:/, // [link](https://...)
  /^#{1,6} \S/m, // # heading
  /(^|\s)`[^`$\n]+`(?=[\s.,;:!?)]|$)/, // `code`, but not `/api/${id}`
];

/** The app shows texts as they are, so Markdown would stay visible. */
export const note = printable.refine(
  (value) => !markdown.some((pattern) => pattern.test(value)),
  "must be plain text without Markdown",
);

/** Text that must say something. */
export const text = note.regex(/\S/, "must not be empty");

export const httpsUrl = z.url({ protocol: /^https$/, error: "must be an https link" });

export const link = z.strictObject({ title: text, url: httpsUrl });
export const notedLink = link.extend({ note: text });
export const term = z.strictObject({ term: text, text });

export const day = z.iso.date();
export const topicLevels = ["intro", "basic", "medium", "advanced"] as const;
export const topicLevel = z.enum(topicLevels);

/** The normal tutorial, and extra parts for priority topics. The database checks it too. */
export const maxTutorialParts = 4;

export const topicId = z.string().regex(/^[a-z]+-\d{2,}$/, "must look like java-17");
export const tutorialId = z
  .string()
  .regex(new RegExp(`^[a-z]+-\\d{2,}(-p[2-${maxTutorialParts}])?$`), "must look like java-17 or java-17-p2");

/** Reports every value that occurs more than once. */
export function duplicates(values: string[]) {
  return [...new Set(values.filter((v, i) => values.indexOf(v) !== i))];
}

/** A relative path below the project folder. */
export const isSafePath = (path: string) =>
  /^[\w@.()[\]-]+(\/[\w@.()[\]-]+)*$/.test(path) && !path.split("/").some((part) => part === ".." || part === ".");
export const isSafeFolder = (name: string) => /^[a-z0-9][a-z0-9-]{1,40}$/.test(name);
