/** Users with answers for the leaderboard, in the local database only: pnpm db:test-users [--remove] */
import { parseArgs } from "node:util";

import { drizzle } from "drizzle-orm/node-postgres";

import * as schema from "../src/db/schema";
import { createTestUsers, removeTestUsers } from "../tests/fixtures/test-users";
import { loadTarget } from "./target";

const { values } = parseArgs({ options: { remove: { type: "boolean", default: false } } });
const db = drizzle(loadTarget("local"), { schema });
try {
  if (values.remove) await removeTestUsers(db);
  else await createTestUsers(db);
  console.log(values.remove ? "The test users are gone." : "The test users are on the leaderboard. Remove them with: pnpm db:test-users --remove");
} finally {
  await db.$client.end();
}
