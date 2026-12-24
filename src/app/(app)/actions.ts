"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";

import { areas, contentKinds, levels, maxReportLength, modes, quizKinds, topicStates } from "@/config/settings";
import { printable, topicId } from "@/content/common";
import { runAction } from "@/lib/action";
import { requireUser } from "@/lib/session";
import { deleteAccount } from "@/services/account";
import { getAuth } from "@/services/auth";
import { chooseTrack, setTopicState, startAccount } from "@/services/choices";
import { UserError } from "@/services/errors";
import { finishContent, getTutorials } from "@/services/learning";
import { extendQuiz, revealSolution, startQuiz, submitAnswer } from "@/services/quiz";
import { reportQuestion } from "@/services/reports";
import { saveSettings } from "@/services/users";

const id = z.string().min(1).max(200);
const quizKind = z.enum(quizKinds);
const contentKind = z.enum(contentKinds);

export async function startQuizAction(input: { kind: string }) {
  const result = await runAction(z.object({ kind: quizKind }), input, (userId, { kind }) => startQuiz(userId, kind));
  refresh();
  return result;
}

export async function extendQuizAction(input: { kind: string }) {
  const result = await runAction(z.object({ kind: quizKind }), input, (userId, { kind }) => extendQuiz(userId, kind));
  refresh();
  return result;
}

const questionRef = z.object({ sessionId: z.uuid(), questionId: id });

export async function revealAction(input: z.input<typeof questionRef>) {
  return runAction(questionRef, input, (userId, { sessionId, questionId }) => revealSolution(userId, sessionId, questionId));
}

const givenAnswer = z.union([
  z.strictObject({ option: z.int().min(0).max(3) }),
  z.strictObject({ knewIt: z.boolean() }),
  z.strictObject({ ticked: z.array(z.int().min(0).max(50)).max(50) }),
]);
const answerInput = questionRef.extend({ given: givenAnswer });

/** Does not refresh the page: the user reads the explanation first. */
export async function answerAction(input: z.input<typeof answerInput>) {
  return runAction(answerInput, input, submitAnswer);
}

export async function finishAction(input: { kind: string; id: string }) {
  const result = await runAction(z.object({ kind: contentKind, id }), input, (userId, { kind, id }) => finishContent(userId, kind, id));
  refresh();
  return result;
}

const trackInput = z.object({ area: z.enum(areas), trackId: id, isChosen: z.boolean() });

export async function chooseTrackAction(input: z.input<typeof trackInput>) {
  const result = await runAction(trackInput, input, (userId, { area, trackId, isChosen }) => chooseTrack(userId, area, trackId, isChosen));
  refresh();
  return result;
}

const topicInput = z.object({
  topicIds: z.array(topicId).min(1).max(100),
  state: z.enum(topicStates).nullable(),
});

export async function setTopicStateAction(input: z.input<typeof topicInput>) {
  const result = await runAction(topicInput, input, (userId, { topicIds, state }) => setTopicState(userId, topicIds, state));
  refresh();
  return result;
}

const timezone = z.string().refine(isTimezone);

const settingsInput = z.strictObject({
  level: z.enum(levels).optional(),
  mode: z.enum(modes).optional(),
  quiet: z.boolean().optional(),
  timezone: timezone.optional(),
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
  const result = await runAction(settingsInput, input, saveSettings);
  refresh();
  return result;
}

const startInput = z.object({ level: z.enum(levels), tracks: z.array(id).min(1).max(100), timezone });

/** Saves the first choices and says which tutorial comes first. */
export async function startAccountAction(input: z.input<typeof startInput>) {
  return runAction(startInput, input, async (userId, choice) => {
    await startAccount(userId, choice);
    return (await getTutorials(userId)).next?.id ?? null;
  });
}

const reportInput = z.object({ questionId: id, text: printable.trim().min(1).max(maxReportLength) });

export async function reportQuestionAction(input: z.input<typeof reportInput>) {
  return runAction(reportInput, input, (userId, { questionId, text }) => reportQuestion(userId, questionId, text));
}

/** The address has to be typed again. Afterwards the browser forgets the session too. */
export async function deleteAccountAction(input: { email: string }) {
  const { email } = await requireUser();
  return runAction(z.object({ email: z.string() }), input, async (userId, typed) => {
    if (typed.email.trim().toLowerCase() !== email.toLowerCase()) throw new UserError("This is not the address of your account.");
    await deleteAccount(userId);
    await getAuth().api.signOut({ headers: await headers() });
  });
}
