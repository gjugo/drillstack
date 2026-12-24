/**
 * Loads the export of the artifact: pnpm db:seed [--content-only] [folder]
 * Safe to run repeatedly.
 */
import { existsSync } from "node:fs";
import { parseArgs } from "node:util";

import { drizzle } from "drizzle-orm/node-postgres";

import * as schema from "../src/db/schema";
import { importContent } from "../src/services/import/content";
import { importProgress } from "../src/services/import/progress";
import type { ImportReport } from "../src/services/import/report";
import { getTotals } from "../src/services/progress";
import { ensureAdmin, getToday } from "../src/services/users";
import { isLocalDatabase, loadEnv } from "./env";
import { readContent, readProgress } from "./read-export";

const { values, positionals } = parseArgs({
  options: { "content-only": { type: "boolean", default: false } },
  allowPositionals: true,
});
const dir = positionals[0] ?? "seed";

if (!existsSync(dir)) {
  console.log(`Nothing to import: there is no ${dir}/ folder. Unpack drillstack-export.zip first.`);
  process.exit(0);
}

loadEnv();
const url = process.env.DATABASE_URL;
if (!url || !isLocalDatabase(url)) {
  console.error("Import refused: DATABASE_URL does not point to localhost.");
  process.exit(1);
}

function print(title: string, report: ImportReport) {
  console.log(`\n${title}`);
  console.table(report.counts());
  for (const { type, id, detail } of report.rejected)
    console.log(`rejected ${type} ${id}: ${detail}`);
  if (report.kept.length) {
    console.log("\nNot overwritten, because they were written or corrected through the MCP tools:");
    for (const { type, id } of report.kept) console.log(`  ${type} ${id}`);
  }
}

const db = drizzle(url, { schema });
try {
  print("Content", await importContent(db, readContent(dir)));

  const progress = values["content-only"] ? undefined : readProgress(dir);
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!progress) console.log("\nNo personal progress imported.");
  else if (!adminEmail)
    console.log("\nPersonal progress skipped: set ADMIN_EMAIL in .env.local first.");
  else {
    const admin = await ensureAdmin(db, adminEmail);
    const { report, exportedPoints } = await importProgress(db, admin.id, progress);
    print("Your progress", report);
    const today = await getToday(admin.id, db);
    const totals = await getTotals(db, admin.id, today);
    console.log(
      `Points: ${totals.points} (export: ${exportedPoints}). ` +
        `Streak: ${totals.streak.current}, best ${totals.streak.best}. Days: ${totals.days}.`,
    );
    if (totals.points !== exportedPoints)
      console.log("The points differ: this database also has days that are not in the export.");
  }
} finally {
  await db.$client.end();
}
