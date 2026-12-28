import { PGlite } from "@electric-sql/pglite";
import { getTableName, is } from "drizzle-orm";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterEach, beforeEach } from "vitest";

import { defaultTimezone } from "@/config/settings";
import type { Database } from "@/db/client";
import * as schema from "@/db/schema";
import { localDay } from "@/domain/day";
import { importContent } from "@/services/import/content";

import { fullExport } from "./fixtures/export";

/** Starting Postgres takes most of a second, a copy a tenth of that. */
let template: Promise<PGlite> | undefined;

async function createTemplate() {
  const client = new PGlite();
  await migrate(drizzle(client), { migrationsFolder: "src/db/migrations" });
  return client;
}

/** Every copy is a whole Postgres in memory. Left open, they add up to many gigabytes, too much for the CI runner. */
const copies: PGlite[] = [];
// What exists before a test, from `beforeAll`, is shared by the file and stays open
beforeEach(() => void copies.splice(0));
afterEach(async () => {
  await Promise.all(copies.splice(0).map((copy) => copy.close()));
});

/** A fresh Postgres in this process, with the real migrations. One made for a single test is closed after it. */
export async function createTestDb(): Promise<Database> {
  const client = (await (await (template ??= createTemplate())).clone()) as PGlite;
  copies.push(client);
  return drizzle(client, { schema });
}

export const today = localDay(defaultTimezone);

/** The same with the made-up content, and with the users ann and bob. */
export async function createFilledDb() {
  const db = await createTestDb();
  await importContent(db, fullExport());
  await db.insert(schema.user).values(["ann", "bob"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  return db;
}

export const tables = Object.values(schema).flatMap((t) => (is(t, PgTable) ? [t as PgTable] : []));

/** The names of the tables with a reference to the user. */
export const personalTables = tables
  .map((table) => getTableConfig(table))
  .filter((t) => t.foreignKeys.some((key) => key.reference().foreignTable === schema.user))
  .map((t) => t.name);

/** Every row of every table, to prove that something changed nothing. */
export async function dump(db: Database) {
  const rows: Record<string, string[]> = {};
  for (const table of tables)
    rows[getTableName(table)] = (await db.select().from(table)).map((r) => JSON.stringify(r)).sort();
  return rows;
}
