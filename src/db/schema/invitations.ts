import { pgTable, text, timestamp } from "drizzle-orm/pg-core";

/** Who may register while registration is closed. Deleted once they have, or after its end. */
export const invitation = pgTable("invitation", {
  /** In lower case. There is no user yet that it could belong to. */
  email: text("email").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});
