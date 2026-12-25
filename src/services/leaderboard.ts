import { and, eq, gte, lte, or, sql } from "drizzle-orm";

import { getDb, type Database } from "@/db/client";
import { answer, userSettings } from "@/db/schema";
import { nicknameRule, parseNickname, periodStart, type BoardPeriod } from "@/domain/leaderboard";

import { UserError } from "./errors";
import { refuseGuest } from "./guests";

const shownPlaces = 50;

/** The user's name on the board, or null for those who are not on it. */
export async function getNickname(userId: string, db: Database = getDb()) {
  const [row] = await db
    .select({ nickname: userSettings.nickname })
    .from(userSettings)
    .where(and(eq(userSettings.userId, userId), userSettings.onLeaderboard));
  return row?.nickname ?? null;
}

/** Puts the user on the board, or changes the name there. */
export async function joinBoard(userId: string, typed: string, db: Database = getDb()) {
  const nickname = parseNickname(typed);
  if (!nickname) throw new UserError(nicknameRule);
  await refuseGuest(userId, "The leaderboard is for people with an account.", db);
  const saved = await db
    .update(userSettings)
    .set({ nickname, onLeaderboard: true })
    .where(eq(userSettings.userId, userId))
    .returning({ userId: userSettings.userId })
    .catch((error: { cause?: { constraint?: string } }) => {
      if (error.cause?.constraint === "user_settings_nickname_once") throw new UserError("Somebody else has this nickname already.");
      throw error;
    });
  if (!saved.length) throw new UserError("Choose your tracks on the start page first.");
}

/** Takes the user off the board and forgets the name. */
export const leaveBoard = (userId: string, db: Database = getDb()) =>
  db.update(userSettings).set({ nickname: null, onLeaderboard: false }).where(eq(userSettings.userId, userId));

/**
 * The first places, and the user's own place wherever it is. Only nicknames
 * leave this function: nobody may learn an id or an address from the board.
 */
export async function getBoard(userId: string, period: BoardPeriod, db: Database = getDb(), now = new Date()) {
  const since = periodStart(period, now);
  const points = sql`sum(${answer.points})`;
  const board = db.$with("board").as(
    db
      .select({
        userId: userSettings.userId,
        nickname: userSettings.nickname,
        points: sql<number>`${points}::int`.as("total"),
        place: sql<number>`(rank() over (order by ${points} desc))::int`.as("place"),
        row: sql<number>`(row_number() over (order by ${points} desc, ${userSettings.nickname}))::int`.as("row"),
      })
      .from(answer)
      .innerJoin(userSettings, and(eq(userSettings.userId, answer.userId), userSettings.onLeaderboard))
      .where(and(answer.ranked, since ? gte(answer.answeredAt, since) : undefined))
      .groupBy(userSettings.userId)
      .having(sql`${points} > 0`),
  );
  return db
    .with(board)
    .select({
      nickname: sql<string>`${board.nickname}`,
      points: board.points,
      place: board.place,
      isOwn: sql<boolean>`${board.userId} = ${userId}`,
    })
    .from(board)
    .where(or(lte(board.row, shownPlaces), eq(board.userId, userId)))
    .orderBy(board.row);
}

export type BoardRow = Awaited<ReturnType<typeof getBoard>>[number];
