import { z } from "zod";

import { code, command, duplicates, isSafeFolder, isSafePath, link, note, notedLink, optionalCommand, printable, term, text } from "./common";

export const issue = (path: PropertyKey[], message: string) =>
  ({ code: "custom", path, message }) as const;

const filePath = z.string().refine(isSafePath, "must be a path below the project folder, such as src/app.ts");

// coding examples --------------------------------------------------------

export const codeBodySchema = z.strictObject({
  stack: text,
  intro: text,
  files: z
    .array(
      z.strictObject({
        name: text,
        path: filePath.optional(),
        about: text,
        // joined with line breaks, the parts give the complete file
        parts: z
          .array(
            z.strictObject({
              title: text,
              text,
              code,
              imports: z.array(z.strictObject({ name: text, text })).optional(),
            }),
          )
          .min(1),
      }),
    )
    .min(1),
  concepts: z.array(term).min(1),
  run: command.optional(),
  setup: z.strictObject({
    dir: z.string().refine(isSafeFolder, "must be a short folder name, such as spring-crud"),
    needs: z.array(z.strictObject({ name: text, check: command })),
    create: command,
    install: optionalCommand,
    extra: z
      .array(z.strictObject({ path: filePath, about: text, code }))
      .optional(),
    start: command,
    open: printable,
    check: z.array(z.strictObject({ cmd: command, expect: text })),
    note,
    docker: z.boolean().optional(),
    tested: z.boolean(),
  }),
  tryIt: z.array(text),
  similar: z.array(notedLink),
  docs: z.array(link).min(1),
  checked: z.enum(["run", "compiled", "docs"]), // how the code was verified
});

// system designs ---------------------------------------------------------

export const diagramSchema = z
  .strictObject({
    title: text,
    nodes: z
      .array(
        z.strictObject({
          id: text,
          label: text,
          note,
          kind: z.enum(["client", "edge", "compute", "data", "msg", "ai", "ops", "ext"]),
          row: z.int().nonnegative(),
          col: z.int().nonnegative(),
        }),
      )
      .min(1),
    edges: z.array(
      z.strictObject({
        from: text,
        to: text,
        label: printable.optional(),
        style: z.literal("async").optional(),
      }),
    ),
    groups: z.array(z.strictObject({ label: text, nodes: z.array(text).min(1) })),
  })
  .superRefine(({ nodes, edges, groups }, ctx) => {
    const ids = new Set(nodes.map((n) => n.id));
    for (const id of duplicates(nodes.map((n) => n.id)))
      ctx.addIssue(issue(["nodes"], `box "${id}" is defined twice`));
    for (const cell of duplicates(nodes.map((n) => `row ${n.row}, column ${n.col}`)))
      ctx.addIssue(issue(["nodes"], `two boxes share ${cell}`));
    edges.forEach(({ from, to }, i) => {
      for (const id of [from, to])
        if (!ids.has(id)) ctx.addIssue(issue(["edges", i], `box "${id}" does not exist`));
    });
    groups.forEach((group, i) => {
      for (const id of group.nodes)
        if (!ids.has(id)) ctx.addIssue(issue(["groups", i], `box "${id}" does not exist`));
    });
  });

/** Boxes to highlight that the diagram does not have. */
export function missingBoxes(diagram: { nodes: { id: string }[] } | undefined, focus: string[] = []) {
  const boxes = new Set(diagram?.nodes.map((n) => n.id));
  return focus.filter((id) => !boxes.has(id));
}

export const tableModelSchema = z
  .strictObject({
    tables: z
      .array(
        z.strictObject({
          name: text,
          note,
          columns: z
            .array(
              z.strictObject({
                name: text,
                type: text,
                key: z.enum(["pk", "fk", "unique", "index"]).optional(),
                note: text.optional(),
              }),
            )
            .min(1),
        }),
      )
      .min(1),
    links: z.array(z.strictObject({ from: text, to: text, label: text })),
  })
  .superRefine(({ tables, links }, ctx) => {
    const names = new Set(tables.map((t) => t.name));
    links.forEach(({ from, to }, i) => {
      // 'job.tenant_id' or 'job (tenant_id, id)'
      for (const end of [from, to]) {
        const table = end.split(/[.\s(]/, 1)[0];
        if (!names.has(table)) ctx.addIssue(issue(["links", i], `table "${table}" does not exist`));
      }
    });
  });

/** Who talks to whom, in order. */
export const sequenceSchema = z
  .strictObject({
    actors: z.array(text).min(2).max(5),
    messages: z
      .array(
        z.strictObject({
          from: text,
          to: text, // the same as `from` for an internal step
          text,
          kind: z.enum(["ok", "deny", "note"]).default("ok"),
        }),
      )
      .min(1),
  })
  .superRefine(({ actors, messages }, ctx) => {
    for (const actor of duplicates(actors)) ctx.addIssue(issue(["actors"], `"${actor}" is listed twice`));
    messages.forEach(({ from, to }, i) => {
      for (const actor of [from, to])
        if (!actors.includes(actor)) ctx.addIssue(issue(["messages", i], `"${actor}" is not one of the actors`));
    });
  });

export const designBodySchema = z
  .strictObject({
    brief: text,
    diagrams: z.strictObject({ arch: diagramSchema, deploy: diagramSchema }),
    services: z.record(
      printable,
      z.strictObject({ name: text, what: text, why: text, instead: text }),
    ),
    steps: z
      .array(
        z.strictObject({
          title: text,
          text,
          points: z.array(term).optional(),
          diagram: z.enum(["arch", "deploy"]).optional(),
          focus: z.array(text).optional(), // boxes of the diagram to highlight
          services: z.array(text).optional(),
          model: tableModelSchema.optional(),
          sequence: sequenceSchema.optional(),
          code: z
            .array(
              z.strictObject({
                name: text,
                lang: text,
                code,
                notes: z.array(term),
                cli: command.optional(),
              }),
            )
            .optional(),
        }),
      )
      .min(1),
    similar: z.array(notedLink),
    docs: z.array(link).min(1),
  })
  .superRefine(({ steps, diagrams, services }, ctx) => {
    steps.forEach((step, i) => {
      for (const id of missingBoxes(step.diagram ? diagrams[step.diagram] : undefined, step.focus))
        ctx.addIssue(issue(["steps", i, "focus"], `box "${id}" does not exist`));
      for (const id of step.services ?? [])
        if (!Object.hasOwn(services, id))
          ctx.addIssue(issue(["steps", i, "services"], `service "${id}" does not exist`));
    });
  });

/** A lesson as it is written later. The plan has its title, level and place. */
const written = { id: text, minutes: z.int().positive() };
export const codeLessonSchema = z.strictObject({ ...written, body: codeBodySchema });
export const designLessonSchema = z.strictObject({ ...written, body: designBodySchema });

export type CodeBody = z.infer<typeof codeBodySchema>;
export type DesignBody = z.infer<typeof designBodySchema>;
export type Diagram = z.infer<typeof diagramSchema>;
export type TableModel = z.infer<typeof tableModelSchema>;
export type Sequence = z.infer<typeof sequenceSchema>;
export type LessonBody = CodeBody | DesignBody;
