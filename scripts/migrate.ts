import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

import { isLocalDatabase, loadEnv } from "./env";

loadEnv();

// Migrations need the direct address, not a connection pooler.
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error("Set DATABASE_URL_UNPOOLED or DATABASE_URL.");
// Databases in the cloud are migrated by the deployment, never from a computer.
if (!isLocalDatabase(url) && !process.env.VERCEL) throw new Error("Refused: the database is not on localhost.");

const db = drizzle(url);
await migrate(db, { migrationsFolder: "src/db/migrations" });
await db.$client.end();
console.log("Migrations are up to date.");
