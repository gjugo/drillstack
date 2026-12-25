import { and, eq, like } from "drizzle-orm";

import type { Database } from "@/db/client";
import { answer, question, user, userSettings } from "@/db/schema";
import { choicePoints, type QuestionLevel } from "@/domain/scoring";

/** Reserved for tests (RFC 2606): no real account can have such an address. */
const domain = "@leaderboard.test";
const day = 24 * 60 * 60 * 1000;
/** Now, last week, last month and before: something for every board. */
const ages = [0, 0, 8 * day, 40 * day];
/** More than the board shows. */
const count = 60;

export const removeTestUsers = (db: Database) => db.delete(user).where(like(user.email, `%${domain}`));

/** Users with ranked answers, and with others that must not count. Made anew each time. */
export async function createTestUsers(db: Database, now = new Date()) {
  const questions = await db
    .select({ id: question.id, level: question.level })
    .from(question)
    .where(and(eq(question.type, "choice"), eq(question.status, "live")))
    .orderBy(question.id)
    .limit(count);
  if (!questions.length) throw new Error("There are no questions. Import content first: pnpm db:seed");

  await removeTestUsers(db);
  const people = Array.from({ length: count }, (_, i) => ({ id: `leaderboard-test-${i + 1}`, number: i + 1 }));
  await db.insert(user).values(people.map(({ id, number }) => ({ id, name: `Tester ${number}`, email: `${number}${domain}`, emailVerified: true })));
  // The last one has points, but did not join.
  await db.insert(userSettings).values(
    people.map(({ id, number }) => ({ userId: id, nickname: number < count ? `Tester ${number}` : null, onLeaderboard: number < count })),
  );
  await db.insert(answer).values(
    people.flatMap(({ id: userId, number }) =>
      questions.slice(0, number).flatMap(({ id: questionId, level }, i) => {
        const isCorrect = (number + i) % 5 !== 0; // not in step with the ages
        const points = choicePoints(level as QuestionLevel, isCorrect, "quiz");
        const answeredAt = new Date(now.getTime() - ages[i % ages.length]);
        return [
          { userId, questionId, isCorrect, points, ranked: true, answeredAt },
          { userId, questionId, isCorrect: true, points: 15, ranked: false, answeredAt: now }, // the same question again
        ];
      }),
    ),
  );
  return count;
}
