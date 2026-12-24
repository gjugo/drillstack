import { sql } from "drizzle-orm";

import type { Database } from "@/db/client";

import type { Tx } from "./ids";
import { ImportReport } from "./report";

/**
 * Every change of the shared content runs in here, one after the other: two at
 * once could both find an id or a text unused.
 */
export async function changeContent(db: Database, change: (tx: Tx, report: ImportReport) => Promise<void>) {
  const report = new ImportReport();
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('content'))`);
    await change(tx, report);
  });
  return report;
}
