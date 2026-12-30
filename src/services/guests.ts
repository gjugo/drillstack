import { and, eq, gt, inArray, lt, notExists } from "drizzle-orm";

import { getDb, type Database } from "@/db/client";
import {
  answer,
  contentDone,
  dailyProgress,
  practice,
  quizSession,
  reviewCard,
  session,
  topicChoice,
  trackChoice,
  user,
  userSettings,
} from "@/db/schema";

import { UserError } from "./errors";
import { asUser, isGuest } from "./users";

/** What a guest takes along. A new table with a `user_id` belongs in here or in the list in `tests/guests.test.ts`. */
const progress = [userSettings, trackChoice, topicChoice, contentDone, quizSession, answer, reviewCard, dailyProgress, practice];

/** For what needs an account. The page hides it too, but anyone could send the request. */
export async function refuseGuest(userId: string, message: string, db: Database = getDb()) {
  if (await isGuest(userId, db)) throw new UserError(message);
}

/**
 * Gives everything a guest did to the account they have just registered. An
 * account that was used before stays as it is: two histories cannot be joined.
 */
export const keepProgress = (guestId: string, userId: string, db: Database = getDb()) =>
  // The guest first: an answer that another tab is just saving has to come along.
  asUser(db, guestId, (guestTx) =>
    asUser(guestTx, userId, async (tx) => {
      for (const table of progress) if (await tx.$count(table, eq(table.userId, userId))) return;
      for (const table of progress) await tx.update(table).set({ userId }).where(eq(table.userId, guestId));
    }),
  );

/**
 * Guests have no other way back than their session, so without one the account
 * is of no use to anybody. The hour leaves alone who is just being signed in.
 */
export async function deleteLostGuests(db: Database = getDb(), now = new Date()) {
  const isOpen = db.select({ id: session.id }).from(session).where(and(eq(session.userId, user.id), gt(session.expiresAt, now)));
  const lost = db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.isAnonymous, true), lt(user.createdAt, new Date(now.getTime() - 60 * 60 * 1000)), notExists(isOpen)))
    .limit(100);
  await db.delete(user).where(inArray(user.id, lost));
}
