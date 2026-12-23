import type { Database } from "@/db/client";
import type { question, topic, track, tutorial } from "@/db/schema";

export type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

/** All ids of a table, to check references before writing. */
export async function idsOf(
  tx: Tx,
  table: typeof track | typeof topic | typeof tutorial | typeof question,
) {
  const rows = await tx.select({ id: table.id }).from(table);
  return new Set(rows.map((row) => row.id));
}
