import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";

import { defaultTimezone } from "@/config/settings";
import type { Database } from "@/db/client";
import { user, userSettings } from "@/db/schema";

/**
 * The admin's account, for imports that run before the first sign-in. The
 * address stays unverified until the first sign-in link has been used.
 */
export async function ensureAdmin(db: Database, adminEmail: string) {
  const email = adminEmail.toLowerCase();
  await db
    .insert(user)
    .values({ id: randomUUID(), email, name: "", role: "admin" })
    .onConflictDoNothing({ target: user.email });
  const [admin] = await db.select().from(user).where(eq(user.email, email));
  return admin;
}

export async function getTimezone(db: Database, userId: string) {
  const [settings] = await db
    .select({ timezone: userSettings.timezone })
    .from(userSettings)
    .where(eq(userSettings.userId, userId));
  return settings?.timezone ?? defaultTimezone;
}
