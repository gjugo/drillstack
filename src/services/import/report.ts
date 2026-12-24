import { isDeepStrictEqual } from "node:util";

import { ZodError } from "zod";

import type { contentImport } from "@/db/schema";

export type Result = (typeof contentImport.$inferSelect)["result"];
export type ItemResult = { type: string; id: string; result: Result; detail: string };

/** What happened to every item of one import. */
export class ImportReport {
  readonly items: ItemResult[] = [];
  /** Items whose stored version won over the imported one. */
  readonly kept: { type: string; id: string }[] = [];

  add(type: string, id: string, result: Result, detail = "") {
    this.items.push({ type, id, result, detail });
  }

  keep(type: string, id: string) {
    this.kept.push({ type, id });
    this.add(type, id, "unchanged");
  }

  /** Runs one item. An error rejects this item only. */
  attempt<T>(type: string, id: string, convert: () => T): T | undefined {
    try {
      return convert();
    } catch (error) {
      this.add(type, id, "rejected", storable(describe(error)));
    }
  }

  get rejected() {
    return this.items.filter((item) => item.result === "rejected");
  }

  /** Counts per type: { question: { created: 369, ... } } */
  counts() {
    const counts: Record<string, Record<Result, number>> = {};
    for (const { type, result } of this.items) {
      counts[type] ??= { created: 0, updated: 0, unchanged: 0, rejected: 0 };
      counts[type][result]++;
    }
    return counts;
  }
}

/** A reason may quote the rejected item, with characters that Postgres refuses. */
const storable = (text: string) => text.toWellFormed().replaceAll("\0", "\ufffd");

function describe(error: unknown) {
  if (error instanceof ZodError)
    return error.issues
      .map(({ path, message }) => (path.length ? `${path.join(".")}: ${message}` : message))
      .join("; ");
  if (error instanceof Error) return error.message;
  throw error;
}

/** What has to happen so that the stored row has every value of the new one. */
export function compare(stored: object | undefined, next: object): Exclude<Result, "rejected"> {
  if (!stored) return "created";
  const same = Object.entries(next).every(([key, value]) =>
    isDeepStrictEqual((stored as Record<string, unknown>)[key], value),
  );
  return same ? "unchanged" : "updated";
}
