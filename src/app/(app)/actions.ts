"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { levels, modes } from "@/config/settings";
import { topicId } from "@/content/common";
import { requireUser } from "@/lib/session";
import { chooseTrack, setTopicState } from "@/services/choices";
import { UserError } from "@/services/errors";
import { finishContent } from "@/services/learning";
import { extendQuiz, revealSolution, startQuiz, submitAnswer } from "@/services/quiz";
import { saveSettings } from "@/services/users";

export type ActionResult<T> = { data: T; error?: undefined } | { error: string };

/** Checks the login and the input, and turns expected problems into a message. */
async function run<S extends z.ZodType, T>(schema: S, input: unknown, change: (userId: string, input: z.output<S>) => Promise<T>): Promise<ActionResult<T>> {
  const user = await requireUser();
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: "This request was not understood. Load the page again." };
  try {
    return { data: await change(user.id, parsed.data) };
  } catch (error) {
    if (error instanceof UserError) return { error: error.message };
    throw error;
  }
}

const id = z.string().min(1).max(200);
const quizKind = z.enum(["daily", "mix"]);
const contentKind = z.enum(["tutorial", "code", "design"]);

export async function startQuizAction(input: { kind: string }) {
  const result = await run(z.object({ kind: quizKind }), input, (userId, { kind }) => startQuiz(userId, kind));
  refresh();
  return result;
}

export async function extendQuizAction(input: { kind: string }) {
  const result = await run(z.object({ kind: quizKind }), input, (userId, { kind }) => extendQuiz(userId, kind));
  refresh();
  return result;
}

const questionRef = z.object({ sessionId: z.uuid(), questionId: id });

export async function revealAction(input: z.input<typeof questionRef>) {
  return run(questionRef, input, (userId, { sessionId, questionId }) => revealSolution(userId, sessionId, questionId));
}

const givenAnswer = z.union([
  z.strictObject({ option: z.int().min(0).max(3) }),
  z.strictObject({ knewIt: z.boolean() }),
  z.strictObject({ ticked: z.array(z.int().min(0).max(50)).max(50) }),
]);
const answerInput = questionRef.extend({ given: givenAnswer });

/** Does not refresh the page: the user reads the explanation first. */
export async function answerAction(input: z.input<typeof answerInput>) {
  return run(answerInput, input, submitAnswer);
}

export async function finishAction(input: { kind: string; id: string }) {
  const result = await run(z.object({ kind: contentKind, id }), input, (userId, { kind, id }) => finishContent(userId, kind, id));
  refresh();
  return result;
}

const trackInput = z.object({ area: z.enum(["quiz", "tutorial", "code", "design"]), trackId: id, isChosen: z.boolean() });

export async function chooseTrackAction(input: z.input<typeof trackInput>) {
  const result = await run(trackInput, input, (userId, { area, trackId, isChosen }) => chooseTrack(userId, area, trackId, isChosen));
  refresh();
  return result;
}

const topicInput = z.object({
  topicIds: z.array(topicId).min(1).max(100),
  state: z.enum(["off", "priority"]).nullable(),
});

export async function setTopicStateAction(input: z.input<typeof topicInput>) {
  const result = await run(topicInput, input, (userId, { topicIds, state }) => setTopicState(userId, topicIds, state));
  refresh();
  return result;
}

const settingsInput = z.strictObject({
  level: z.enum(levels).optional(),
  mode: z.enum(modes).optional(),
  quiet: z.boolean().optional(),
  timezone: z.string().refine(isTimezone).optional(),
});

function isTimezone(timeZone: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export async function saveSettingsAction(input: z.input<typeof settingsInput>) {
  const result = await run(settingsInput, input, saveSettings);
  refresh();
  return result;
}
