import { printable } from "@/content/common";
import type { Database } from "@/db/client";
import type { question, topic, track, tutorial } from "@/db/schema";

export type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

export const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((row) => [row.id, row]));

/** The id of an item that was not checked yet. Undefined if the database could not even look for it. */
export function idOf(raw: unknown) {
  if (typeof raw === "object" && raw && "id" in raw) return printable.safeParse(raw.id).data;
}

/** Refuses an id that was already used. Call it last, so that a rejected item does not use up its id. */
export function onlyOnce(where: string) {
  const seen = new Set<string>();
  return (id: string) => {
    if (seen.has(id)) throw new Error(`this id occurs twice in ${where}`);
    seen.add(id);
  };
}

/** All ids of a table, to check references before writing. */
export async function idsOf(
  tx: Tx,
  table: typeof track | typeof topic | typeof tutorial | typeof question,
) {
  const rows = await tx.select({ id: table.id }).from(table);
  return new Set(rows.map((row) => row.id));
}
