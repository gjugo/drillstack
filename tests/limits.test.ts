import { sql } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";

import type { Database } from "@/db/client";
import { rateLimit } from "@/db/schema";
import { consume } from "@/services/limits";

import { createTestDb } from "./db";

let db: Database;
beforeEach(async () => {
  db = await createTestDb();
});

const limit = { max: 2, window: 60 };
const expire = () => db.update(rateLimit).set({ resetsAt: sql`now() - interval '1 second'` });

test("counts every use, also at the same time, and starts again after the window", async () => {
  const uses = await Promise.all(Array.from({ length: 5 }, () => consume(db, "a", limit)));
  expect(uses.filter((use) => use.allowed)).toHaveLength(2);
  const refused = await consume(db, "a", limit);
  expect(refused.allowed).toBe(false);
  expect(refused.retryAfter).toBeGreaterThan(50);
  expect(refused.retryAfter).toBeLessThanOrEqual(60);
  expect((await consume(db, "b", limit)).allowed).toBe(true);
  await expire();
  expect(await consume(db, "a", limit)).toEqual({ allowed: true, retryAfter: null });
});

test("keeps no readable address, and no old rows", async () => {
  await consume(db, "link:ann@example.com", limit);
  expect(JSON.stringify(await db.select().from(rateLimit))).not.toContain("ann");
  await expire();
  await consume(db, "other", limit);
  expect(await db.$count(rateLimit)).toBe(1);
});
