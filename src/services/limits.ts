import { createHash } from "node:crypto";

import { eq, inArray, sql } from "drizzle-orm";

import { limits, type Limit } from "@/config/limits";
import { getDb, type Database } from "@/db/client";
import { rateLimit } from "@/db/schema";

/** Keys contain addresses, which nobody needs to read. */
const hashed = (key: string) => createHash("sha256").update(key).digest("hex");

/**
 * Counts one use and says whether it was still allowed. One statement, so that
 * requests at the same time cannot all see the old number. Never call it in a
 * transaction: a use that fails has to count too.
 */
export async function consume(db: Database, key: string, { max, window }: Limit) {
  const isOver = sql`${rateLimit.resetsAt} <= now()`;
  const reset = sql`now() + make_interval(secs => ${window})`;
  const [{ count, seconds }] = await db
    .insert(rateLimit)
    .values({ key: hashed(key), count: 1, resetsAt: reset })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql`case when ${isOver} then 1 else ${rateLimit.count} + 1 end`,
        resetsAt: sql`case when ${isOver} then ${reset} else ${rateLimit.resetsAt} end`,
      },
    })
    .returning({ count: rateLimit.count, seconds: sql<number>`ceil(extract(epoch from ${rateLimit.resetsAt} - now()))::int` });
  if (count === 1) await deleteOld(db);
  const allowed = count <= max;
  return { allowed, retryAfter: allowed ? null : Math.max(1, seconds) };
}

/** Rows that somebody else is using are left for the next time. */
const deleteOld = (db: Database) =>
  db.execute(sql`
    delete from ${rateLimit} where key in (
      select key from ${rateLimit} where resets_at < now() limit 100 for update skip locked
    )`);

const keyOf = (what: keyof typeof limits, who: string) => `${what}:${who.toLowerCase()}`;

export const countUse = (what: keyof typeof limits, who: string, db: Database = getDb()) =>
  consume(db, keyOf(what, who), limits[what]);

/** For something that was counted but did not happen: it can be tried again at once. */
export const forgetUse = (what: keyof typeof limits, who: string, db: Database = getDb()) =>
  db.delete(rateLimit).where(eq(rateLimit.key, hashed(keyOf(what, who))));

/** Everything that is counted for one person. */
export const forgetLimits = (db: Database, { id, email }: { id: string; email: string }) =>
  db.delete(rateLimit).where(
    inArray(
      rateLimit.key,
      Object.keys(limits).flatMap((what) => [id, email].map((who) => hashed(keyOf(what as keyof typeof limits, who)))),
    ),
  );
