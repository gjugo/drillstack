import { randomUUID } from "node:crypto";

import { and, desc, eq, max, sql } from "drizzle-orm";

import { defaultTimezone, type Level, type Mode } from "@/config/settings";
import { getDb, type Database } from "@/db/client";
import { answer, contentDone, quizSession, session, user, userSettings } from "@/db/schema";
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

/** `null` until the user has been through the first steps, unless there are settings from an import. */
export async function findSettings(userId: string, db: Database = getDb()): Promise<Settings | null> {
  const [row] = await db
    .select({
      level: userSettings.level,
      mode: userSettings.mode,
      timezone: userSettings.timezone,
      quiet: userSettings.quiet,
    })
    .from(userSettings)
    .where(eq(userSettings.userId, userId));
  return row ?? null;
}

export const getSettings = async (userId: string, db: Database = getDb()): Promise<Settings> =>
  (await findSettings(userId, db)) ?? { level: "senior", mode: "quiz", timezone: defaultTimezone, quiet: false };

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

export type UserGroup = "registered" | "guests";
export const usersPerPage = 50;

// Null in accounts from before there were guests.
const inGroup = { registered: sql`${user.isAnonymous} is not true`, guests: sql`${user.isAnonymous} is true` };

export async function countUsers(db: Database = getDb()) {
  const [counts] = await db
    .select({
      registered: sql<number>`(count(*) filter (where ${inGroup.registered}))::int`,
      guests: sql<number>`(count(*) filter (where ${inGroup.guests}))::int`,
    })
    .from(user);
  return counts;
}

/**
 * Who uses the app, last active first. Nothing is stored for it: the last
 * activity is the latest time that a visit left behind. A visit without an
 * answer or a finished item is known to about a day, as long as its session
 * exists. For the admin only; the page checks the role.
 */
export async function listUsers(group: UserGroup, wantedPage: number, db: Database = getDb()) {
  const counts = await countUsers(db);
  const pages = Math.max(1, Math.ceil(counts[group] / usersPerPage));
  const page = Math.min(Math.max(1, wantedPage), pages);

  const visited = db.select({ at: max(session.updatedAt) }).from(session).where(eq(session.userId, user.id));
  const answered = db.select({ at: max(answer.answeredAt) }).from(answer).where(eq(answer.userId, user.id));
  const finished = db.select({ at: max(contentDone.finishedAt) }).from(contentDone).where(eq(contentDone.userId, user.id));
  const completed = db.select({ at: max(quizSession.completedAt) }).from(quizSession).where(eq(quizSession.userId, user.id));
  // The tables of Better Auth keep UTC without saying so.
  const lastActiveAt = sql<Date>`greatest(${user.createdAt} at time zone 'UTC', ${visited} at time zone 'UTC', ${answered}, ${finished}, ${completed})`
    .mapWith(answer.answeredAt)
    .as("last_active_at");

  const rows = await db
    .select({ id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt, lastActiveAt })
    .from(user)
    .where(inGroup[group])
    .orderBy(desc(lastActiveAt), user.id)
    .limit(usersPerPage)
    .offset((page - 1) * usersPerPage);
  // The address of a guest is made up.
  return { counts, page, pages, rows: rows.map((row) => ({ ...row, email: group === "guests" ? null : row.email })) };
}
