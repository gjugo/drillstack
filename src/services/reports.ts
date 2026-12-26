import { and, asc, eq, isNull } from "drizzle-orm";

import { getDb, type Database } from "@/db/client";
import { question, questionReport, quizSession, sessionItem } from "@/db/schema";

import { UserError } from "./errors";
import { refuseGuest } from "./guests";

/** Tells the admin what is wrong with a question. Only for questions the user was asked. */
export async function reportQuestion(userId: string, questionId: string, text: string, db: Database = getDb()) {
  // Claude reads the reports, so they do not come from just anyone.
  await refuseGuest(userId, "Reports are for people with an account.", db);
  const [asked] = await db
    .select({ id: sessionItem.questionId })
    .from(sessionItem)
    .innerJoin(quizSession, eq(quizSession.id, sessionItem.sessionId))
    .where(and(eq(quizSession.userId, userId), eq(sessionItem.questionId, questionId)))
    .limit(1);
  if (!asked) throw new UserError("This question is not part of your set.");
  const report = { text, createdAt: new Date(), resolvedAt: null };
  await db
    .insert(questionReport)
    .values({ userId, questionId, ...report })
    .onConflictDoUpdate({ target: [questionReport.userId, questionReport.questionId], set: report });
}

/** Questions with open reports, the longest waiting first. Does not say who reported. */
export async function getOpenReports(db: Database = getDb()) {
  const rows = await db
    .select({ question, text: questionReport.text, createdAt: questionReport.createdAt })
    .from(questionReport)
    .innerJoin(question, eq(question.id, questionReport.questionId))
    .where(isNull(questionReport.resolvedAt))
    .orderBy(asc(questionReport.createdAt));
  return [...Map.groupBy(rows, (row) => row.question.id).values()].map((group) => ({
    question: group[0].question,
    texts: group.map((row) => row.text),
  }));
}

/** Closes all reports of a question. */
export const resolveReports = async (questionId: string, db: Database = getDb()) => {
  await db
    .update(questionReport)
    .set({ resolvedAt: new Date() })
    .where(and(eq(questionReport.questionId, questionId), isNull(questionReport.resolvedAt)));
};
