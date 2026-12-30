import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

import * as schema from "@/db/schema";
import { saveExplanations } from "@/services/authoring";
import { getSource } from "@/services/explanations";
import { importContent } from "@/services/import/content";

import { fullExport } from "../fixtures/export";
import { guided } from "../fixtures/guided";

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
  await saveExplanations(
    [
      explain("question", "design-o01", "simple", { text: "A shop in simple words." }, await getSource(db, "question", "design-o01")),
      explain("question", "design-o01", "guided", guided, await getSource(db, "question", "design-o01")),
      explain(
        "code",
        "java-01",
        "steps",
        {
          steps: ["Import", "Main"].map((title) => ({ title, simple: `${title} in simple words.`, details: `${title} in more detail.`, code: "jshell" })),
        },
        await getSource(db, "code", "java-01"),
      ),
    ],
    {},
    db,
  );
  await db.$client.end();
}

const explain = (type: string, id: string, variant: string, body: object, source: { sourceHash: string } | null) => ({ type, id, variant, body, sourceHash: source!.sourceHash });
