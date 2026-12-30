"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";

import { areas, contentKinds, defaultTimezone, levels, maxNotesLength, maxReportLength, modes, quizKinds, topicStates } from "@/config/settings";
import { anyId as id, printable, topicId } from "@/content/common";
import { phaseIds } from "@/domain/practice";
import { runAction } from "@/lib/action";
import { deleteAccount, deletionPhrase } from "@/services/account";
import { getMaterial } from "@/services/ask";
import { getAuth } from "@/services/auth";
import { chooseTrack, setTopicState, startAccount } from "@/services/choices";
import { UserError } from "@/services/errors";
import { joinBoard, leaveBoard } from "@/services/leaderboard";
import { getTutorials, reopenContent } from "@/services/learning";
import { revealPhase, saveNotes, scorePhase, startPractice } from "@/services/practice";
import { extendQuiz, revealSolution, startQuiz } from "@/services/quiz";
import { reportQuestion } from "@/services/reports";
import { answerQuestion, finishItem } from "@/services/today";
import { saveSettings } from "@/services/users";

const quizKind = z.enum(quizKinds);
const contentKind = z.enum(contentKinds);

export async function startQuizAction(input: { kind: string }) {
  const result = await runAction(z.object({ kind: quizKind }), input, ({ id: userId }, { kind }) => startQuiz(userId, kind));
  refresh();
  return result;
}

export async function extendQuizAction(input: { kind: string }) {
  const result = await runAction(z.object({ kind: quizKind }), input, ({ id: userId }, { kind }) => extendQuiz(userId, kind));
  refresh();
  return result;
}

const questionRef = z.object({ sessionId: z.uuid(), questionId: id });

export async function revealAction(input: z.input<typeof questionRef>) {
  return runAction(questionRef, input, ({ id: userId }, { sessionId, questionId }) => revealSolution(userId, sessionId, questionId));
}

const givenAnswer = z.union([
  z.strictObject({ option: z.int().min(0).max(3) }),
  z.strictObject({ knewIt: z.boolean() }),
  z.strictObject({ ticked: z.array(z.int().min(0).max(50)).max(50) }),
]);
const answerInput = questionRef.extend({ given: givenAnswer });

/** Does not refresh the page: the user reads the explanation first. */
export async function answerAction(input: z.input<typeof answerInput>) {
  return runAction(answerInput, input, ({ id: userId }, answer) => answerQuestion(userId, answer));
}

export async function startPracticeAction(input: { questionId: string }) {
  const result = await runAction(z.object({ questionId: id }), input, ({ id: userId }, { questionId }) => startPractice(userId, questionId));
  refresh();
  return result;
}

const phaseRef = z.object({ practiceId: z.uuid(), phase: z.enum(phaseIds) });
const phaseWork = phaseRef.extend({
  // Only the writer reads them. Postgres stores neither of these in JSON, and a pasted one must not cost the notes.
  notes: z.string().max(maxNotesLength).transform((notes) => notes.toWellFormed().replaceAll("\0", "")),
  seconds: z.int().min(0),
});
const phaseScore = phaseRef.extend({ ticked: z.array(z.int().min(0).max(50)).max(50) });

/** Runs while the user types, so it does not refresh the page. */
export async function saveNotesAction(input: z.input<typeof phaseWork>) {
  return runAction(phaseWork, input, ({ id: userId }, work) => saveNotes(userId, work));
}

export async function revealPhaseAction(input: z.input<typeof phaseWork>) {
  const result = await runAction(phaseWork, input, ({ id: userId }, work) => revealPhase(userId, work));
  refresh();
  return result;
}

export async function scorePhaseAction(input: z.input<typeof phaseScore>) {
  const result = await runAction(phaseScore, input, ({ id: userId }, score) => scorePhase(userId, score));
  refresh();
  return result;
}

const contentRef = z.object({ kind: contentKind, id });

export async function finishAction(input: { kind: string; id: string }) {
  const result = await runAction(contentRef, input, ({ id: userId }, { kind, id }) => finishItem(userId, kind, id));
  refresh();
  return result;
}

export async function reopenAction(input: { kind: string; id: string }) {
  const result = await runAction(contentRef, input, ({ id: userId }, { kind, id }) => reopenContent(userId, kind, id));
  refresh();
  return result;
}

/** The text of a tutorial or lesson for a prompt. What the reader asks stays in the browser. */
export async function materialAction(input: { kind: string; id: string }) {
  return runAction(contentRef, input, (user, { kind, id }) => getMaterial(user, kind, id));
}

const trackInput = z.object({ area: z.enum(areas), trackId: id, isChosen: z.boolean() });

export async function chooseTrackAction(input: z.input<typeof trackInput>) {
  const result = await runAction(trackInput, input, ({ id: userId }, { area, trackId, isChosen }) => chooseTrack(userId, area, trackId, isChosen));
  refresh();
  return result;
}

const topicInput = z.object({
  topicIds: z.array(topicId).min(1).max(100),
  state: z.enum(topicStates).nullable(),
});

export async function setTopicStateAction(input: z.input<typeof topicInput>) {
  const result = await runAction(topicInput, input, ({ id: userId }, { topicIds, state }) => setTopicState(userId, topicIds, state));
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
  const result = await runAction(settingsInput, input, ({ id: userId }, changes) => saveSettings(userId, changes));
  refresh();
  return result;
}

/** Whether the nickname is allowed is for the service to say, with a message. */
const nicknameInput = z.object({ nickname: z.string().max(200) });

export async function joinBoardAction(input: z.input<typeof nicknameInput>) {
  const result = await runAction(nicknameInput, input, ({ id: userId }, { nickname }) => joinBoard(userId, nickname));
  refresh();
  return result;
}

export async function leaveBoardAction() {
  const result = await runAction(z.undefined(), undefined, async ({ id: userId }) => void (await leaveBoard(userId)));
  refresh();
  return result;
}

/** The user did not choose the time zone here, so one that only the browser knows must not stop them. */
const startInput = z.object({ level: z.enum(levels), tracks: z.array(id).min(1).max(100), timezone: timezone.catch(defaultTimezone) });

/** Saves the first choices and says which tutorial comes first. */
export async function startAccountAction(input: z.input<typeof startInput>) {
  return runAction(startInput, input, async ({ id: userId }, choice) => {
    await startAccount(userId, choice);
    return (await getTutorials(userId)).next?.id ?? null;
  });
}

const reportInput = z.object({ questionId: id, text: printable.trim().min(1).max(maxReportLength) });

export async function reportQuestionAction(input: z.input<typeof reportInput>) {
  return runAction(reportInput, input, ({ id: userId }, { questionId, text }) => reportQuestion(userId, questionId, text));
}

/** The address, or the name of a guest, has to be typed again. Afterwards the browser forgets the session too. */
export async function deleteAccountAction(input: { typed: string }) {
  return runAction(z.object({ typed: z.string() }), input, async (user, { typed }) => {
    if (typed.trim().toLowerCase() !== deletionPhrase(user).toLowerCase())
      throw new UserError("This does not belong to your account.");
    await deleteAccount(user.id);
    await getAuth().api.signOut({ headers: await headers() });
  });
}
