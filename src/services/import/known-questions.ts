import { inArray } from "drizzle-orm";

import type { StoredQuestion } from "@/content/question";
import { parseTutorialId } from "@/content/tutorial";
import { question, topic, track, tutorial } from "@/db/schema";

import { byId, idsOf, type Tx } from "./ids";

/**
 * What is stored already, to check new questions against. With `ids` only
 * these come with their full content.
 */
export async function loadKnownQuestions(tx: Tx, ids?: string[]) {
  const tracks = await idsOf(tx, track);
  const topics = await idsOf(tx, topic);
  const tutorials = await idsOf(tx, tutorial);
  const questions = byId(await tx.select().from(question).where(ids && inArray(question.id, ids)));
  const hashes = new Map<string, string>();
  const idByHash = new Map<string, string>();

  function remember({ id, promptHash }: { id: string; promptHash: string }) {
    idByHash.delete(hashes.get(id) ?? "");
    hashes.set(id, promptHash);
    idByHash.set(promptHash, id);
  }
  for (const row of await tx.select({ id: question.id, promptHash: question.promptHash }).from(question)) remember(row);

  /** Throws the reason why a question cannot be saved. */
  function check({ id, trackId, topicId, tutorialId, promptHash }: StoredQuestion) {
    if (!tracks.has(trackId)) throw new Error(`track ${trackId} does not exist`);
    if (!topics.has(topicId)) throw new Error(`topic ${topicId} does not exist`);
    if (tutorialId && !tutorials.has(tutorialId)) throw new Error(`tutorial ${tutorialId} does not exist`);
    if (tutorialId && parseTutorialId(tutorialId).topicId !== topicId)
      throw new Error(`tutorial ${tutorialId} does not belong to topic ${topicId}`);
    const twin = idByHash.get(promptHash);
    if (twin && twin !== id) throw new Error(`same text as question ${twin}`);
  }

  return { questions, check, remember };
}
