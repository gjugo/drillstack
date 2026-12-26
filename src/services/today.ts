import { sections, type SectionId } from "@/config/sections";
import { getDb, type Database } from "@/db/client";
import { nextPart, type PartState } from "@/domain/next-part";

import { getLessons, getTutorials } from "./learning";
import { getProgress } from "./progress";
import { getQuizShares, hasSet } from "./quiz";

type Part = PartState & {
  /** The tutorial or lesson that waits. */
  item: { id: string; title: string } | null;
  /** A guest had today's. */
  isUsedUp: boolean;
};

async function getState(userId: string, db: Database) {
  const [progress, shares] = await Promise.all([getProgress(userId, db), getQuizShares(userId, db)]);
  const finished = progress.done.get(progress.today);

  async function load(id: SectionId): Promise<Part> {
    if (id === "review" || id === "mix") {
      const share = finished?.has(id) ? 1 : shares[id];
      // Picking questions takes several queries, so only for a set without an answer.
      const isReady = share > 0 || (await hasSet(userId, id === "review" ? "daily" : "mix", db));
      return { share, isReady, item: null, isUsedUp: false };
    }
    const { next: item, isUsedUp } = await (id === "tutorial" ? getTutorials(userId, db) : getLessons(userId, id, db));
    return { share: finished?.has(id) ? 1 : 0, isReady: Boolean(item), item, isUsedUp };
  }
  return { progress, shares, finished, load };
}

/** What the user has done today and what is next. */
export async function getTodaysParts(userId: string, db: Database = getDb()) {
  const { progress, load } = await getState(userId, db);
  const parts = Object.fromEntries(await Promise.all(sections.map(async ({ id }) => [id, await load(id)] as const))) as Record<SectionId, Part>;
  return { progress, parts, next: nextPart(parts) };
}

/** Only what is next, without a look at the parts after it. The same order as `nextPart`. */
export async function getNextPart(userId: string, db: Database = getDb()) {
  const { shares, finished, load } = await getState(userId, db);
  const open = sections.filter(({ id }) => !finished?.has(id));
  const isBegun = (id: SectionId) => (id === "review" || id === "mix") && shares[id] > 0 && shares[id] < 1;
  for (const section of [...open.filter((s) => isBegun(s.id)), ...open.filter((s) => !isBegun(s.id))]) {
    const { share, isReady, item } = await load(section.id);
    if (isReady && share < 1) return { ...section, item };
  }
  return null;
}
