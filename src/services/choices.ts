import { and, eq, inArray } from "drizzle-orm";

import { getDb, type Database } from "@/db/client";
import { lesson, topicChoice, track, trackChoice } from "@/db/schema";

import { UserError } from "./errors";
import { asUser } from "./users";

export type Area = (typeof trackChoice.$inferSelect)["area"];
export type TopicState = (typeof topicChoice.$inferSelect)["state"];

/** All tracks of an area in the order they are shown. */
export async function getTracks(area: Area, db: Database = getDb()) {
  const tracks = await db.select({ id: track.id, title: track.title }).from(track).orderBy(track.position);
  if (area === "quiz" || area === "tutorial") return tracks;
  const used = await db.selectDistinct({ id: lesson.track }).from(lesson).where(eq(lesson.kind, area)).orderBy(lesson.track);
  const ids = new Set(used.map((l) => l.id));
  return [
    ...tracks.filter((t) => ids.has(t.id)),
    ...used.filter((l) => !tracks.some((t) => t.id === l.id)).map(({ id }) => ({ id, title: clouds[id] ?? id })),
  ];
}

/** System designs belong to a cloud instead of a track. */
const clouds: Record<string, string> = { gcp: "Google Cloud", aws: "AWS" };

/** The tracks with the user's choice. Whoever has never chosen gets all of them. */
export async function getChosenTracks(userId: string, area: Area, db: Database = getDb()) {
  const tracks = await getTracks(area, db);
  const rows = await db
    .select({ id: trackChoice.track })
    .from(trackChoice)
    .where(and(eq(trackChoice.userId, userId), eq(trackChoice.area, area)));
  const chosen = new Set(rows.map((r) => r.id));
  return tracks.map((t) => ({ ...t, isChosen: !tracks.some((x) => chosen.has(x.id)) || chosen.has(t.id) }));
}

export const chooseTrack = (userId: string, area: Area, trackId: string, isChosen: boolean, db: Database = getDb()) =>
  asUser(db, userId, async (tx) => {
    const tracks = await getChosenTracks(userId, area, tx);
    if (!tracks.some((t) => t.id === trackId)) throw new UserError("This area does not exist.");
    const next = tracks.filter((t) => (t.id === trackId ? isChosen : t.isChosen));
    if (!next.length) throw new UserError("Keep at least one area.");
    await tx.delete(trackChoice).where(and(eq(trackChoice.userId, userId), eq(trackChoice.area, area)));
    await tx.insert(trackChoice).values(next.map((t, position) => ({ userId, area, track: t.id, position })));
  });

export async function getTopicStates(userId: string, db: Database = getDb()) {
  const rows = await db.select().from(topicChoice).where(eq(topicChoice.userId, userId));
  return new Map(rows.map((r) => [r.topicId, r.state]));
}

/** `null` is the normal state: neither switched off nor a priority. */
export const setTopicState = (userId: string, topicIds: string[], state: TopicState | null, db: Database = getDb()) =>
  asUser(db, userId, async (tx) => {
    if (!topicIds.length) return;
    await tx.delete(topicChoice).where(and(eq(topicChoice.userId, userId), inArray(topicChoice.topicId, topicIds)));
    if (state) await tx.insert(topicChoice).values(topicIds.map((topicId) => ({ userId, topicId, state })));
  });
