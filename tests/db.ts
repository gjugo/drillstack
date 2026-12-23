import { PGlite } from "@electric-sql/pglite";
import { getTableName, is } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

import type { Database } from "@/db/client";
import * as schema from "@/db/schema";

/** A fresh Postgres in this process, with the real migrations. */
export async function createTestDb(): Promise<Database> {
  const db = drizzle(new PGlite(), { schema });
  await migrate(db, { migrationsFolder: "src/db/migrations" });
  return db;
}

/** Every row of every table, to prove that something changed nothing. */
export async function dump(db: Database) {
  const tables = Object.values(schema).flatMap((t) => (is(t, PgTable) ? [t as PgTable] : []));
  const rows: Record<string, string[]> = {};
  for (const table of tables)
    rows[getTableName(table)] = (await db.select().from(table)).map((r) => JSON.stringify(r)).sort();
  return rows;
}
