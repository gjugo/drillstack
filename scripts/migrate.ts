import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

import { directUrl, isLocalDatabase, loadEnv } from "./env";

// Read before .env.local, which may contain VERCEL too, for example after `vercel env pull`.
const isDeployment = Boolean(process.env.VERCEL);
loadEnv();

const url = directUrl();
if (!url) throw new Error("Set DATABASE_URL_UNPOOLED or DATABASE_URL.");
// Databases in the cloud are migrated by the deployment, never from a computer.
if (!isLocalDatabase(url) && !isDeployment) throw new Error("Refused: the database is not on localhost.");

const db = drizzle(url);
await migrate(db, { migrationsFolder: "src/db/migrations" });
await db.$client.end();
console.log("Migrations are up to date.");
