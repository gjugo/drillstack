import { sql } from "drizzle-orm";
import { beforeEach, describe, expect, test } from "vitest";

import type { Database } from "@/db/client";
import { answer, contentDone, quizSession, session, user } from "@/db/schema";
import { listUsers, usersPerPage } from "@/services/users";

import { createTestDb, createFilledDb } from "./db";

const at = (day: number, hour = 12) => new Date(Date.UTC(2026, 0, day, hour));
const person = (id: string, more: Partial<typeof user.$inferInsert> = {}) => ({ id, name: id, email: `${id}@example.com`, createdAt: at(1), ...more });
const visit = (userId: string, updatedAt: Date) => ({ id: `${userId}-${updatedAt.getTime()}`, token: `${userId}-${updatedAt.getTime()}`, userId, updatedAt, expiresAt: at(30) });

let db: Database;

describe("the overview of users", () => {
  beforeEach(async () => {
    db = await createTestDb();
  });

  test("keeps guests and registered users apart, and hides the made-up address", async () => {
    await db.insert(user).values([
      person("ann"),
      person("old", { isAnonymous: null, createdAt: at(2) }), // from before there were guests
      person("boss", { role: "admin", createdAt: at(3) }),
      person("Sleepy Semaphore 42", { isAnonymous: true }),
    ]);
    const registered = await listUsers("registered", 1, db);
    expect(registered.counts).toEqual({ registered: 3, guests: 1 });
    expect(registered.rows.map((row) => [row.email, row.role])).toEqual([
      ["boss@example.com", "admin"],
      ["old@example.com", "user"],
      ["ann@example.com", "user"],
    ]);
    const guests = await listUsers("guests", 1, db);
    expect(guests.rows).toEqual([
      { id: "Sleepy Semaphore 42", name: "Sleepy Semaphore 42", email: null, role: "user", createdAt: at(1), lastActiveAt: at(1) },
    ]);
  });

  test("shows the last active first, page by page, and never an empty page", async () => {
    const count = usersPerPage + 1;
    await db.insert(user).values(Array.from({ length: count }, (_, i) => person(`u${i}`)));
    await db.insert(session).values([visit("u7", at(5)), visit("u7", at(9)), visit("u3", at(6))]);
    const first = await listUsers("registered", 1, db);
    expect(first).toMatchObject({ page: 1, pages: 2 });
    expect(first.rows.slice(0, 2).map((row) => row.id)).toEqual(["u7", "u3"]);
    const last = await listUsers("registered", 99, db);
    expect(last).toMatchObject({ page: 2, pages: 2 });
    expect(new Set([...first.rows, ...last.rows].map((row) => row.id)).size).toBe(count);
    expect(await listUsers("guests", 1, db)).toMatchObject({ rows: [], page: 1, pages: 1 });
  });
});

describe("the last activity", () => {
  beforeEach(async () => {
    db = await createFilledDb();
    await db.update(user).set({ createdAt: at(1) });
  });

  const lastOf = async (id: string) => (await listUsers("registered", 1, db)).rows.find((row) => row.id === id)?.lastActiveAt;

  test("is the latest of all that leaves a time, and the registration without any", async () => {
    const steps = [
      () => db.insert(session).values(visit("ann", at(2))),
      () => db.insert(answer).values({ userId: "ann", questionId: "bulk-java-1", isCorrect: true, points: 1, ranked: false, answeredAt: at(3) }),
      () => db.insert(contentDone).values({ userId: "ann", kind: "tutorial", contentId: "java-01", doneOn: "2026-01-04", finishedAt: at(4) }),
      () => db.insert(quizSession).values({ userId: "ann", kind: "mix", day: "2026-01-05", mode: "quiz", required: 1, completedAt: at(5) }),
      () => db.insert(session).values(visit("ann", at(6))),
    ];
    expect(await lastOf("ann")).toEqual(at(1));
    for (const [i, step] of steps.entries()) {
      await step();
      expect(await lastOf("ann")).toEqual(at(i + 2));
    }
    expect(await lastOf("bob")).toEqual(at(1));
  });

  test("compares times with and without a time zone, wherever the database runs", async () => {
    await db.execute(sql`set time zone 'America/New_York'`);
    await db.insert(session).values(visit("ann", at(2, 12)));
    await db.insert(answer).values({ userId: "ann", questionId: "bulk-java-1", isCorrect: true, points: 1, ranked: false, answeredAt: at(2, 14) });
    expect(await lastOf("ann")).toEqual(at(2, 14));
    expect(await lastOf("bob")).toEqual(at(1));
  });
});
