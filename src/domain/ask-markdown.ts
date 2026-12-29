import type { Diagram, Sequence, TableModel } from "@/content/lesson";

/** Building blocks for the prompts of "Ask a question". Blocks are joined with an empty line; what is missing leaves nothing behind. */
type Block = string | false | null | undefined;
export const blocks = (...parts: Block[]) => parts.filter(Boolean).join("\n\n");

/** Content is plain text. A line of it must not open a code block or a new part of the prompt. */
export const plain = (text: string) => text.trim().replace(/^(\s*)(?=`{3}|~{3}|#{1,6}\s)/gm, "$1\\");

/** What the reader wrote can be anything, such as a code block without an end. A quote keeps it in. */
export const quote = (text: string) =>
  text
    .trim()
    .split("\n")
    .map((line) => `> ${line}`.trimEnd())
    .join("\n");

/** The fence is longer than any in the code, so the code cannot close it. */
export function fenced(code: string, language = "") {
  const longest = Math.max(2, ...(code.match(/`+/g) ?? []).map((run) => run.length));
  const fence = "`".repeat(longest + 1);
  return `${fence}${/^[\w+#-]+$/.test(language) ? language : ""}\n${code.replace(/^\n+|\s+$/g, "")}\n${fence}`;
}

/** Further lines of an item are indented, or they would end the list. */
const item = (mark: string, text: string) => `${mark} ${plain(text).replace(/\n+/g, `\n${" ".repeat(mark === "-" ? 2 : mark.length + 1)}`)}`;
export const list = (items: string[]) => items.map((text) => item("-", text)).join("\n");
export const numbered = (items: string[]) => items.map((text, i) => item(`${i + 1}.`, text)).join("\n");

export const termList = (items: { term: string; text: string }[]) => list(items.map(({ term, text }) => `**${term}**: ${text}`));
export const linkList = (links: { title: string; url: string }[]) => list(links.map(({ title, url }) => `[${title}](${url})`));

/** A part with its heading, or nothing if there is nothing in it. */
export const part = (title: string, ...content: Block[]) => content.some(Boolean) && blocks(`### ${title}`, ...content);

/** Who talks to whom. One name is enough for an internal step. */
const way = (from: string, to: string) => (from === to ? from : `${from} -> ${to}`);

/** The names of boxes, which refer to each other by id. */
export function boxNames({ nodes }: Diagram) {
  const names = new Map(nodes.map((n) => [n.id, n.label]));
  return (id: string) => names.get(id) ?? "?";
}

export function diagramText(diagram: Diagram) {
  const { nodes, edges, groups } = diagram;
  const name = boxNames(diagram);
  return blocks(
    "Parts:",
    list(nodes.map(({ label, note }) => (note ? `${label}: ${note}` : label))),
    edges.length > 0 && "Connections:",
    list(edges.map(({ from, to, label, style }) => `${way(name(from), name(to))}${label ? `: ${label}` : ""}${style === "async" ? " (async)" : ""}`)),
    groups.length > 0 && "Groups:",
    list(groups.map((g) => `${g.label}: ${g.nodes.map(name).join(", ")}`)),
  );
}

export const flowText = (diagram: Diagram, flow: { from: string; to: string; text: string }[]) => {
  const name = boxNames(diagram);
  return numbered(flow.map(({ from, to, text }) => `${way(name(from), name(to))}: ${text}`));
};

const kinds = { ok: "", deny: " (refused)", note: " (note)" };
export const sequenceText = ({ messages }: Sequence) => numbered(messages.map(({ from, to, text, kind }) => `${way(from, to)}: ${text}${kinds[kind]}`));

const keys = { pk: "primary key", fk: "foreign key", unique: "unique", index: "index" };
export const tablesText = ({ tables, links }: TableModel) =>
  blocks(
    ...tables.flatMap(({ name, note, columns }) => [
      `Table \`${name}\`${note ? ` (${note})` : ""}:`,
      list(columns.map((c) => `\`${c.name}\` ${c.type}${c.key ? `, ${keys[c.key]}` : ""}${c.note ? `: ${c.note}` : ""}`)),
    ]),
    links.length > 0 && "Relations:",
    list(links.map(({ from, to, label }) => `${from} -> ${to}: ${label}`)),
  );
