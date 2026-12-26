import { randomUUID } from "node:crypto";

import { and, eq } from "drizzle-orm";

import { defaultTimezone, type Level, type Mode } from "@/config/settings";
import { getDb, type Database } from "@/db/client";
import { user, userSettings } from "@/db/schema";
import { localDay } from "@/domain/day";

import type { Tx } from "./import/ids";

export type Settings = { level: Level; mode: Mode; timezone: string; quiet: boolean };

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

export async function isAdmin(userId: string, db: Database = getDb()) {
  return (await db.$count(user, and(eq(user.id, userId), eq(user.role, "admin")))) > 0;
}

/** Somebody who tries the app without having registered. */
export async function isGuest(userId: string, db: Database = getDb()) {
  return (await db.$count(user, and(eq(user.id, userId), eq(user.isAnonymous, true)))) > 0;
}

/**
 * Runs changes of one user one after the other. Two tabs or a double click
 * would otherwise read the same state and both write.
 */
export function asUser<T>(db: Database, userId: string, change: (tx: Tx) => Promise<T>) {
  return db.transaction(async (tx) => {
    await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for("no key update");
    return change(tx);
  });
}

export async function getSettings(userId: string, db: Database = getDb()): Promise<Settings> {
  const [row] = await db
    .select({
      level: userSettings.level,
      mode: userSettings.mode,
      timezone: userSettings.timezone,
      quiet: userSettings.quiet,
    })
    .from(userSettings)
    .where(eq(userSettings.userId, userId));
  return row ?? { level: "senior", mode: "quiz", timezone: defaultTimezone, quiet: false };
}

/** Whether the user has been through the first steps, or has settings from an import. */
export const hasSettings = async (userId: string, db: Database = getDb()) =>
  (await db.$count(userSettings, eq(userSettings.userId, userId))) > 0;

export async function saveSettings(userId: string, changes: Partial<Settings>, db: Database = getDb()) {
  if (!Object.keys(changes).length) return;
  await db
    .insert(userSettings)
    .values({ userId, ...changes })
    .onConflictDoUpdate({ target: userSettings.userId, set: changes });
}

/** Today in the user's own time zone. */
export async function getToday(userId: string, db: Database = getDb()) {
  return localDay((await getSettings(userId, db)).timezone);
}
