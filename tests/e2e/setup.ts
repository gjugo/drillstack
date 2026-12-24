import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

import * as schema from "@/db/schema";
import { importContent } from "@/services/import/content";

import { fullExport } from "../fixtures/export";

import { adminDatabaseUrl, databaseName, databaseUrl } from "./env";

/** A new database with the made-up content for every run. */
export default async function setup() {
  const server = drizzle(adminDatabaseUrl);
  await server.execute(sql.raw(`drop database if exists ${databaseName} with (force)`));
  await server.execute(sql.raw(`create database ${databaseName}`));
  await server.$client.end();

  const db = drizzle(databaseUrl, { schema });
  await migrate(db, { migrationsFolder: "src/db/migrations" });
  await importContent(db, fullExport());
  await db.$client.end();
}
