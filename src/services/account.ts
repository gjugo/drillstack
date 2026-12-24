import { eq, inArray, or, sql } from "drizzle-orm";

import { getDb, type Database } from "@/db/client";
import {
  account,
  answer,
  contentDone,
  dailyProgress,
  oauthConsent,
  questionReport,
  quizSession,
  reviewCard,
  session,
  sessionItem,
  topicChoice,
  trackChoice,
  user,
  userSettings,
  verification,
} from "@/db/schema";

import { forgetLimits } from "./limits";
import { asUser } from "./users";

/**
 * Everything stored about one user, except secrets such as session tokens. A
 * new table with a `user_id` belongs in here; `tests/account.test.ts` checks it.
 */
export async function exportAccount(userId: string, db: Database = getDb()) {
  const [profile] = await db
    .select({ email: user.email, name: user.name, role: user.role, createdAt: user.createdAt })
    .from(user)
    .where(eq(user.id, userId));
  if (!profile) return null;

  /** The rows without the column that is the same in all of them. */
  async function own<T extends { userId: string | null }>(rows: Promise<T[]>) {
    return (await rows).map(({ userId, ...row }) => (void userId, row));
  }
  const sets = await own(db.select().from(quizSession).where(eq(quizSession.userId, userId)).orderBy(quizSession.day));
  const items = sets.length
    ? await db
        .select()
        .from(sessionItem)
        .where(inArray(sessionItem.sessionId, sets.map((s) => s.id)))
        .orderBy(sessionItem.position)
    : [];
  const itemsOf = Map.groupBy(items, (item) => item.sessionId);

  return {
    exportedAt: new Date(),
    profile,
    settings: (await own(db.select().from(userSettings).where(eq(userSettings.userId, userId)))).at(0) ?? null,
    tracks: await own(db.select().from(trackChoice).where(eq(trackChoice.userId, userId))),
    topics: await own(db.select().from(topicChoice).where(eq(topicChoice.userId, userId))),
    finished: await own(db.select().from(contentDone).where(eq(contentDone.userId, userId))),
    days: await own(db.select().from(dailyProgress).where(eq(dailyProgress.userId, userId)).orderBy(dailyProgress.day)),
    sets: sets.map((set) => ({
      ...set,
      questions: (itemsOf.get(set.id) ?? []).map(({ sessionId, ...item }) => (void sessionId, item)),
    })),
    answers: await own(db.select().from(answer).where(eq(answer.userId, userId)).orderBy(answer.id)),
    reviewCards: await own(db.select().from(reviewCard).where(eq(reviewCard.userId, userId))),
    reports: await own(db.select().from(questionReport).where(eq(questionReport.userId, userId))),
    signIns: await db
      .select({ createdAt: session.createdAt, expiresAt: session.expiresAt, ipAddress: session.ipAddress, userAgent: session.userAgent })
      .from(session)
      .where(eq(session.userId, userId)),
    signInMethods: await db
      .select({ provider: account.providerId, createdAt: account.createdAt })
      .from(account)
      .where(eq(account.userId, userId)),
    programsWithAccess: await db
      .select({ program: oauthConsent.clientId, scopes: oauthConsent.scopes, createdAt: oauthConsent.createdAt })
      .from(oauthConsent)
      .where(eq(oauthConsent.userId, userId)),
  };
}

/**
 * Deletes the account and all that belongs to it. Most tables follow the
 * `user` row by themselves. Unused sign-in links do not: one of them would
 * bring the account back.
 */
export const deleteAccount = (userId: string, db: Database = getDb()) =>
  asUser(db, userId, async (tx) => {
    const [profile] = await tx.select({ id: user.id, email: user.email }).from(user).where(eq(user.id, userId));
    if (!profile) return;
    // With the quotes, so that a@b.example is not found in aa@b.example.
    const mentions = (value: string) => sql<boolean>`position(${JSON.stringify(value.toLowerCase())} in lower(${verification.value})) > 0`;
    await tx.delete(verification).where(or(mentions(profile.email), mentions(profile.id)));
    await forgetLimits(tx, profile);
    await tx.delete(user).where(eq(user.id, userId));
  });
