import { eq, sum } from "drizzle-orm";

import type { Database } from "@/db/client";
import { dailyProgress } from "@/db/schema";
import type { Day } from "@/domain/day";
import { streak } from "@/domain/streak";

/** Total points and streak of one user. */
export async function getTotals(db: Database, userId: string, today: Day) {
  const days = await db
    .select({ day: dailyProgress.day, reviewDone: dailyProgress.reviewDone })
    .from(dailyProgress)
    .where(eq(dailyProgress.userId, userId));
  const [{ points }] = await db
    .select({ points: sum(dailyProgress.points).mapWith(Number) })
    .from(dailyProgress)
    .where(eq(dailyProgress.userId, userId));
  const finished = days.filter((d) => d.reviewDone).map((d) => d.day);
  return { points: points ?? 0, days: days.length, streak: streak(finished, today) };
}
