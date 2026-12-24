import { sql } from "drizzle-orm";

import { getDb, type Database } from "@/db/client";

/** Whether the database answers. */
export async function isHealthy(db: Database = getDb()) {
  try {
    await db.execute(sql`select 1`);
    return true;
  } catch {
    console.error("The database does not answer.");
    return false;
  }
}
