import type { CodeBody, DesignBody } from "@/content/lesson";
import { getDb, type Database } from "@/db/client";
import { codeMaterial, designMaterial, tutorialMaterial } from "@/domain/ask-lessons";
import { withDraft } from "@/lib/drafts";

import { getTracks } from "./choices";
import { UserError } from "./errors";
import { getLesson, getLessons, getTutorial, getTutorials, type ContentKind, type LessonKind } from "./learning";

type Reader = { id: string; role: string; isAnonymous?: boolean | null };

/**
 * A tutorial or lesson as text for a prompt. The same rules as on its page:
 * readers get what is live, an admin also a draft, and a guest only what is
 * open to them today.
 */
export async function getMaterial(user: Reader, kind: ContentKind, id: string, db: Database = getDb()) {
  const material = await (kind === "tutorial" ? getTutorialMaterial(user, id, db) : getLessonMaterial(user, kind, id, db));
  if (!material) throw new UserError("This item is not open to you.");
  return material;
}

async function getTutorialMaterial(user: Reader, id: string, db: Database) {
  if (user.isAnonymous) {
    const { tracks } = await getTutorials(user.id, db);
    if (!tracks.some((t) => t.topics.some((topic) => topic.parts.some((p) => p.id === id && p.isOpen)))) return null;
  }
  const [found, tracks] = await Promise.all([
    getTutorial(id, "live", db).then((live) => withDraft(user, live, () => getTutorial(id, "draft", db))),
    getTracks("tutorial", db),
  ]);
  if (!found) return null;
  const { item } = found;
  return tutorialMaterial({ ...item, trackTitle: tracks.find((t) => t.id === item.trackId)?.title ?? item.trackId });
}

async function getLessonMaterial(user: Reader, kind: LessonKind, id: string, db: Database) {
  if (user.isAnonymous) {
    const { tracks } = await getLessons(user.id, kind, db);
    if (!tracks.some((t) => t.lessons.some((l) => l.id === id && l.isOpen))) return null;
  }
  const found = await withDraft(user, await getLesson(kind, id, "live", db), () => getLesson(kind, id, "draft", db));
  if (!found) return null;
  const { title, body } = found.item;
  return kind === "code" ? codeMaterial({ title, body: body as CodeBody }) : designMaterial({ title, body: body as DesignBody });
}
