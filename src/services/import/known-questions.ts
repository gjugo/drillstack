import type { StoredQuestion } from "@/content/question";
import { parseTutorialId } from "@/content/tutorial";
import { question, topic, track, tutorial } from "@/db/schema";

import { idsOf, type Tx } from "./ids";

/** What is stored already, to check new questions against. */
export async function loadKnownQuestions(tx: Tx) {
  const tracks = await idsOf(tx, track);
  const topics = await idsOf(tx, topic);
  const tutorials = await idsOf(tx, tutorial);
  const questions = new Map<string, StoredQuestion>();
  const idByHash = new Map<string, string>();

  function remember(row: StoredQuestion) {
    const stored = questions.get(row.id);
    if (stored) idByHash.delete(stored.promptHash);
    questions.set(row.id, row);
    idByHash.set(row.promptHash, row.id);
  }
  // The database only has rows that passed the schema.
  for (const row of await tx.select().from(question)) remember(row as StoredQuestion);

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
