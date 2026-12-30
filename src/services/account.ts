import { eq, getTableColumns, or, sql } from "drizzle-orm";

import { getDb, type Database } from "@/db/client";
import {
  account,
  answer,
  contentDone,
  dailyProgress,
  oauthConsent,
  practice,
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

import { removeInvitation } from "./invitations";
import { forgetLimits } from "./limits";
import { asUser } from "./users";

/**
 * Everything stored about one user, except secrets such as session tokens. A
 * new table with a `user_id` belongs in here; `tests/account.test.ts` checks it.
 */
export async function exportAccount(userId: string, db: Database = getDb()) {
  const [profile] = await db
    .select({ email: user.email, name: user.name, image: user.image, role: user.role, createdAt: user.createdAt })
    .from(user)
    .where(eq(user.id, userId));
  if (!profile) return null;

  const columns = { userId: false } as const;
  const [settings, tracks, topics, finished, days, sets, items, answers, reviewCards, practices, reports, signIns, signInMethods, programsWithAccess] =
    await Promise.all([
      db.query.userSettings.findFirst({ columns, where: eq(userSettings.userId, userId) }),
      db.query.trackChoice.findMany({ columns, where: eq(trackChoice.userId, userId) }),
      db.query.topicChoice.findMany({ columns, where: eq(topicChoice.userId, userId) }),
      db.query.contentDone.findMany({ columns, where: eq(contentDone.userId, userId) }),
      db.query.dailyProgress.findMany({ columns, where: eq(dailyProgress.userId, userId), orderBy: dailyProgress.day }),
      db.query.quizSession.findMany({ columns, where: eq(quizSession.userId, userId), orderBy: quizSession.day }),
      db
        .select(getTableColumns(sessionItem))
        .from(sessionItem)
        .innerJoin(quizSession, eq(quizSession.id, sessionItem.sessionId))
        .where(eq(quizSession.userId, userId))
        .orderBy(sessionItem.position),
      db.query.answer.findMany({ columns, where: eq(answer.userId, userId), orderBy: answer.id }),
      db.query.reviewCard.findMany({ columns, where: eq(reviewCard.userId, userId) }),
      db.query.practice.findMany({ columns, where: eq(practice.userId, userId), orderBy: practice.startedAt }),
      db.query.questionReport.findMany({ columns, where: eq(questionReport.userId, userId) }),
      db
        .select({ createdAt: session.createdAt, expiresAt: session.expiresAt, ipAddress: session.ipAddress, userAgent: session.userAgent })
        .from(session)
        .where(eq(session.userId, userId)),
      db.select({ provider: account.providerId, accountId: account.accountId, createdAt: account.createdAt }).from(account).where(eq(account.userId, userId)),
      db
        .select({ program: oauthConsent.clientId, scopes: oauthConsent.scopes, createdAt: oauthConsent.createdAt })
        .from(oauthConsent)
        .where(eq(oauthConsent.userId, userId)),
    ]);
  const itemsOf = Map.groupBy(items, (item) => item.sessionId);

  return {
    exportedAt: new Date(),
    profile,
    settings: settings ?? null,
    tracks,
    topics,
    finished,
    days,
    sets: sets.map((set) => ({ ...set, questions: itemsOf.get(set.id) ?? [] })),
    answers,
    reviewCards,
    practices,
    reports,
    signIns,
    signInMethods,
    programsWithAccess,
  };
}

/** What somebody types to confirm it. The address of a guest is made up, and they never see it. */
export const deletionPhrase = (user: { name: string; email: string; isAnonymous?: boolean | null }) => (user.isAnonymous ? user.name : user.email);

/**
 * Deletes the account and all that belongs to it. Most tables follow the
 * `user` row by themselves. Unused sign-in links and invitations do not: they
 * would bring the account back.
 */
export const deleteAccount = (userId: string, db: Database = getDb()) =>
  asUser(db, userId, async (tx) => {
    const [profile] = await tx.select({ id: user.id, email: user.email }).from(user).where(eq(user.id, userId));
    if (!profile) return;
    // With the quotes, so that a@b.example is not found in aa@b.example.
    const mentions = (value: string) => sql<boolean>`position(${JSON.stringify(value.toLowerCase())} in lower(${verification.value})) > 0`;
    await tx.delete(verification).where(or(mentions(profile.email), mentions(profile.id)));
    await removeInvitation(profile.email, tx);
    await forgetLimits(tx, profile);
    await tx.delete(user).where(eq(user.id, userId));
  });
