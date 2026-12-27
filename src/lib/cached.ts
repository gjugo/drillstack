import { cacheLife, cacheTag, revalidateTag } from "next/cache";

import { makeSourceKey, sourceKeyOf } from "@/content/explanation";
import type { SavedItem } from "@/services/authoring";
import { getLesson, getTutorial, type LessonKind } from "@/services/learning";

/**
 * Every server keeps its own copy, and an expired tag reaches only the server
 * that expired it. So a copy lives for minutes, not hours.
 */
const contentLife = { stale: 60, revalidate: 60, expire: 300 };

/**
 * Content that is the same for everyone. Whoever changes an item must expire
 * its tag; nothing about a user may ever be read in here.
 */
export const contentTag = (kind: "tutorial" | LessonKind, id: string) => makeSourceKey(kind, id);

/** Changed items must not stay in the cache. Questions are never in it. */
export function expireSaved(items: SavedItem[]) {
  for (const { type, id, result } of items) {
    if (type === "question" || (result !== "created" && result !== "updated")) continue;
    // An explanation is kept with its item.
    revalidateTag(type === "explanation" ? sourceKeyOf(id) : contentTag(type, id), { expire: 0 });
  }
}

export async function cachedTutorial(id: string) {
  "use cache";
  cacheLife(contentLife);
  cacheTag(contentTag("tutorial", id));
  return getTutorial(id);
}

export async function cachedLesson(kind: LessonKind, id: string) {
  "use cache";
  cacheLife(contentLife);
  cacheTag(contentTag(kind, id));
  return getLesson(kind, id);
}
