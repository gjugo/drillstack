import { createHash } from "node:crypto";

import { z } from "zod";

import { code, note, text } from "./common";
import { diagramSchema, issue, missingBoxes, sequenceSchema, tableModelSchema, type CodeBody, type DesignBody, type LessonBody } from "./lesson";

/**
 * Texts that explain an item once more. They belong to one version of it:
 * `sourceHash` says which, and after a correction they are not shown any more.
 */

const stages = z.array(z.strictObject({ label: text, note })).min(2).max(8);

const pictures = ["sequence", "model", "stack", "timeline"] as const;

export const screenSchema = z
  .strictObject({
    title: text,
    text,
    code: code.optional(),
    diagram: text.optional(), // the name of one of the diagrams
    focus: z.array(text).optional(), // boxes of the diagram to highlight
    // at most one of these
    sequence: sequenceSchema.optional(),
    model: tableModelSchema.optional(),
    stack: stages.optional(), // layers or parts, from top to bottom
    timeline: stages.optional(), // stages in time
  })
  .superRefine((screen, ctx) => {
    if (pictures.filter((name) => screen[name]).length > 1)
      ctx.addIssue({ code: "custom", message: `use only one of ${pictures.join(", ")}` });
  });

export const walkthroughSchema = z
  .strictObject({
    diagrams: z.record(text, diagramSchema).optional(),
    screens: z.array(screenSchema).min(3).max(12),
  })
  .superRefine(({ diagrams = {}, screens }, ctx) => {
    screens.forEach(({ diagram, focus = [] }, i) => {
      if (diagram && !Object.hasOwn(diagrams, diagram)) return ctx.addIssue(issue(["screens", i, "diagram"], `diagram "${diagram}" does not exist`));
      for (const id of missingBoxes(diagram ? diagrams[diagram] : undefined, focus))
        ctx.addIssue(issue(["screens", i, "focus"], `box "${id}" does not exist`));
    });
  });

export const simpleSchema = z.strictObject({ text });

export const stepTextsSchema = z.strictObject({
  // one for each step, in order, with the title of the step
  steps: z.array(z.strictObject({ title: text, simple: text, details: text, code: code.optional() })).min(1),
});

/** A diagram with a useful number of boxes. The description tells it to the clients of the MCP server. */
const sizedDiagram = (min: number, max: number) =>
  diagramSchema
    .refine(({ nodes }) => nodes.length >= min && nodes.length <= max, { path: ["nodes"], message: `must have ${min} to ${max} boxes` })
    .describe(`${min} to ${max} boxes`);

/** The model answer of an open design question in four parts. */
export const breakdownSchema = z
  .strictObject({
    arch: sizedDiagram(4, 11), // the components and how they talk
    // where the parts run
    deploy: sizedDiagram(3, 11)
      .refine(({ groups }) => groups.length > 0, { path: ["groups"], message: "must have at least one group, such as a zone or a region" })
      .describe("3 to 11 boxes in at least one group, such as a zone or a region"),
    // the main path in order; `from` and `to` are boxes of `arch`, the same one for an internal step
    flow: z
      .array(z.strictObject({ from: text, to: text, text }))
      .min(3)
      .max(8)
      .describe("from and to are ids of boxes in arch, the same one for an internal step"),
    explanation: z.array(z.strictObject({ title: text, text })).min(2).max(5),
  })
  .superRefine(({ arch, flow }, ctx) => {
    flow.forEach(({ from, to }, i) => {
      for (const id of new Set(missingBoxes(arch, [from, to]))) ctx.addIssue(issue(["flow", i], `box "${id}" does not exist`));
    });
  });

const item = {
  id: text, // of the item that is explained
  sourceHash: text, // from get_content
};
const question = z.literal("question");

export const explanationSchema = z.discriminatedUnion("variant", [
  z.strictObject({ ...item, type: question, variant: z.literal("simple"), body: simpleSchema }),
  z.strictObject({ ...item, type: z.enum(["question", "tutorial"]), variant: z.literal("walkthrough"), body: walkthroughSchema }),
  z.strictObject({ ...item, type: z.enum(["code", "design"]), variant: z.literal("steps"), body: stepTextsSchema }),
  z.strictObject({ ...item, type: question, variant: z.literal("breakdown"), body: breakdownSchema }),
]);

export type Walkthrough = z.infer<typeof walkthroughSchema>;
export type Screen = z.infer<typeof screenSchema>;
export type StepText = z.infer<typeof stepTextsSchema>["steps"][number];
export type Breakdown = z.infer<typeof breakdownSchema>;
type Explanation = z.infer<typeof explanationSchema>;
export type ExplanationBody = Explanation["body"];
type VariantBody<E> = E extends Explanation ? Pick<E, "variant" | "body"> : never;
/** A body with the variant that says which form it has. */
export type ExplanationText = VariantBody<Explanation>;

/** 'question:java-018' names an item among all types. */
export const makeSourceKey = (type: string, id: string) => `${type}:${id}`;

/** 'question:java-018:simple' */
export const makeExplanationId = (type: string, id: string, variant: string) => `${makeSourceKey(type, id)}:${variant}`;

/** The key of the item that this explanation belongs to. */
export const sourceKeyOf = (explanationId: string) => explanationId.slice(0, explanationId.lastIndexOf(":"));

/** The same for the same content, in whatever order the database returns its keys. */
export function hashSource(source: object) {
  const sorted = JSON.stringify(source, (_, value: unknown) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
      : value,
  );
  return createHash("sha256").update(sorted).digest("hex").slice(0, 16);
}

/** The titles of the steps that get texts, in the order of the page. The summary at the end of a coding example has none. */
export const stepTitles = (kind: "code" | "design", body: LessonBody) =>
  kind === "code"
    ? (body as CodeBody).files.flatMap((file) => file.parts.map((part) => part.title))
    : (body as DesignBody).steps.map((step) => step.title);
