import { drizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

import { env } from "@/config/env";

import * as schema from "./schema";

/** Postgres over `pg` in the app, PGlite in tests. */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

let db: Database | undefined;

export function getDb(): Database {
  return (db ??= drizzle(env().DATABASE_URL, { schema }));
}
