import type { CodeBody, DesignBody } from "@/content/lesson";
import { getDb, type Database } from "@/db/client";
import { codeMaterial, designMaterial, tutorialMaterial } from "@/domain/ask-lessons";
import { withDraft } from "@/lib/drafts";

import { getTracks } from "./choices";
import { UserError } from "./errors";
import { getLesson, getTutorial, isOpenTo, type ContentKind, type LessonKind } from "./learning";

type Reader = { id: string; role: string; isAnonymous?: boolean | null };

/**
 * A tutorial or lesson as text for a prompt. The same rules as on its page:
 * readers get what is live, an admin also a draft, and a guest only what is
 * open to them today.
 */
export async function getMaterial(user: Reader, kind: ContentKind, id: string, db: Database = getDb()) {
  const isOpen = await isOpenTo(user, kind, id, db);
  const material = isOpen && (await (kind === "tutorial" ? getTutorialMaterial(user, id, db) : getLessonMaterial(user, kind, id, db)));
  if (!material) throw new UserError("This item is not open to you.");
  return material;
}

async function getTutorialMaterial(user: Reader, id: string, db: Database) {
  const found = await withDraft(user, await getTutorial(id, "live", db), () => getTutorial(id, "draft", db));
  if (!found) return null;
  const { item } = found;
  const track = (await getTracks("tutorial", db)).find((t) => t.id === item.trackId);
  return tutorialMaterial({ ...item, trackTitle: track?.title ?? item.trackId });
}

async function getLessonMaterial(user: Reader, kind: LessonKind, id: string, db: Database) {
  const found = await withDraft(user, await getLesson(kind, id, "live", db), () => getLesson(kind, id, "draft", db));
  if (!found) return null;
  const { title, body } = found.item;
  return kind === "code" ? codeMaterial({ title, body: body as CodeBody }) : designMaterial({ title, body: body as DesignBody });
}
