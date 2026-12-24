import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/** How often something was done in the current window. Keys are hashed; old rows are deleted. */
export const rateLimit = pgTable(
  "rate_limit",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull(),
    resetsAt: timestamp("resets_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("rate_limit_resets_at").on(t.resetsAt)],
);
