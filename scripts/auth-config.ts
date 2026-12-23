/** Only for the Better Auth CLI: `pnpm auth:generate`. */
import { drizzle } from "drizzle-orm/node-postgres";

import { createAuth } from "../src/services/auth";

export const auth = createAuth(drizzle("postgres://unused") as never, {
  baseURL: "http://localhost:3000",
  secret: "only-used-to-generate-the-database-schema",
  adminEmail: "admin@example.com",
  sendLink: () => {},
});
