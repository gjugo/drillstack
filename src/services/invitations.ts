import { and, asc, eq, gt, lte } from "drizzle-orm";
import { z } from "zod";

import { invitationDays } from "@/config/settings";
import { getDb, type Database } from "@/db/client";
import { invitation, user } from "@/db/schema";

import { UserError } from "./errors";

/** Lets the owner of an address register while registration is closed. Inviting again starts the days anew. */
export async function invite(typed: string, db: Database = getDb(), now = new Date()) {
  const { data: email } = z.email().safeParse(typed.trim().toLowerCase());
  if (!email) throw new UserError("This is not a complete e-mail address.");
  if (await db.$count(user, eq(user.email, email))) throw new UserError("This address has an account already.");
  const expiresAt = new Date(now.getTime() + invitationDays * 24 * 60 * 60 * 1000);
  await db.insert(invitation).values({ email, expiresAt }).onConflictDoUpdate({ target: invitation.email, set: { expiresAt } });
}

export const isInvited = async (email: string, db: Database = getDb(), now = new Date()) =>
  (await db.$count(invitation, and(eq(invitation.email, email.toLowerCase()), gt(invitation.expiresAt, now)))) > 0;

/** The open ones, for the admin only. The page checks the role. */
export const listInvitations = (db: Database = getDb(), now = new Date()) =>
  db.select().from(invitation).where(gt(invitation.expiresAt, now)).orderBy(asc(invitation.expiresAt), asc(invitation.email));

/** Taken back by the admin, or used. */
export async function removeInvitation(email: string, db: Database = getDb()) {
  await db.delete(invitation).where(eq(invitation.email, email.toLowerCase()));
}

export async function deleteExpiredInvitations(db: Database = getDb(), now = new Date()) {
  await db.delete(invitation).where(lte(invitation.expiresAt, now));
}
