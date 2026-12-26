import { beforeEach, expect, test } from "vitest";

import type { Database } from "@/db/client";
import { invitation, user } from "@/db/schema";
import { deleteExpiredInvitations, invite, isInvited, listInvitations, removeInvitation } from "@/services/invitations";

import { createTestDb } from "./db";

const day = 24 * 60 * 60 * 1000;
const start = new Date("2026-01-01T12:00:00Z");
const after = (days: number) => new Date(start.getTime() + days * day);

let db: Database;
beforeEach(async () => {
  db = await createTestDb();
});

test("an invitation counts for its address only, however it is written", async () => {
  await invite(" Eve@Example.com ", db, start);
  expect(await listInvitations(db, start)).toEqual([{ email: "eve@example.com", expiresAt: after(30) }]);
  expect(await isInvited("EVE@example.com", db, start)).toBe(true);
  expect(await isInvited("bob@example.com", db, start)).toBe(false);
  await removeInvitation("Eve@example.com", db);
  expect(await isInvited("eve@example.com", db, start)).toBe(false);
});

test("it ends after 30 days, and inviting again starts anew", async () => {
  await invite("eve@example.com", db, start);
  expect(await isInvited("eve@example.com", db, after(29))).toBe(true);
  expect(await isInvited("eve@example.com", db, after(30))).toBe(false);
  expect(await listInvitations(db, after(30))).toEqual([]);
  await invite("eve@example.com", db, after(20));
  expect(await listInvitations(db, after(40))).toEqual([{ email: "eve@example.com", expiresAt: after(50) }]);
});

test("only those that have ended are deleted", async () => {
  await invite("old@example.com", db, start);
  await invite("new@example.com", db, after(1));
  await deleteExpiredInvitations(db, after(30));
  expect((await db.select().from(invitation)).map((row) => row.email)).toEqual(["new@example.com"]);
});

test("somebody with an account, or half an address, cannot be invited", async () => {
  await db.insert(user).values({ id: "ann", name: "", email: "ann@example.com" });
  await expect(invite("Ann@example.com", db)).rejects.toThrow("has an account already");
  for (const typed of ["", "eve", "eve@example", "eve@example.com, bob@example.com"])
    await expect(invite(typed, db)).rejects.toThrow("not a complete e-mail address");
  expect(await listInvitations(db)).toEqual([]);
});
