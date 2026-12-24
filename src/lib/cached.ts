import { cacheLife, cacheTag } from "next/cache";

import { getLesson, getTutorial, type LessonKind } from "@/services/learning";

/**
 * Content that is the same for everyone. Whoever changes an item must expire
 * its tag; nothing about a user may ever be read in here.
 */
export const contentTag = (kind: "tutorial" | LessonKind, id: string) => `${kind}:${id}`;

export async function cachedTutorial(id: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(contentTag("tutorial", id));
  return getTutorial(id);
}

export async function cachedLesson(kind: LessonKind, id: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(contentTag(kind, id));
  return getLesson(kind, id);
}
