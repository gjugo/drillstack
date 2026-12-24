import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool } from "pg";

import { env } from "@/config/env";

import * as schema from "./schema";

/** Postgres over `pg` in the app, PGlite in tests. */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

let db: Database | undefined;

function connect() {
  const pool = new Pool({ connectionString: env().DATABASE_URL, connectionTimeoutMillis: 10_000, idleTimeoutMillis: 5_000 });
  // The server may close connections, as Neon does. Without a listener that ends the process.
  pool.on("error", () => console.error("An idle database connection was closed."));
  // The pool does not listen while a transaction uses the connection. The next query of the transaction fails, so nothing is hidden.
  pool.on("connect", (client) => client.on("error", () => {}));
  // Closes idle connections before Vercel pauses the function.
  if (process.env.VERCEL) attachDatabasePool(pool);
  return drizzle(pool, { schema });
}

export function getDb(): Database {
  return (db ??= connect());
}
