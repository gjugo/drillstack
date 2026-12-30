import { and, asc, count, eq, gt, inArray, isNull, sql } from "drizzle-orm";

import type { Mode } from "@/config/settings";
import type { Breakdown, Walkthrough } from "@/content/explanation";
import type { QuestionBody } from "@/content/question";
import { getDb, type Database } from "@/db/client";
import {
  answer,
  contentDone,
  dailyProgress,
  question,
  quizSession,
  reviewCard,
  sessionItem,
  track,
  tutorial,
} from "@/db/schema";
import { addDays, localDay, type Day } from "@/domain/day";
import { questionVariants } from "@/domain/explanations";
import { isPlausible } from "@/domain/leaderboard";
import {
  covers,
  nextCard,
  nextOpenCard,
  pickMix,
  pickOpen,
  pickReview,
  type Card,
  type Cards,
} from "@/domain/questions";
import { shuffle } from "@/domain/random";
import { choicePoints, reviewBonus, scoreOpen, type QuestionLevel } from "@/domain/scoring";

import { getChosenTracks, getTopicStates } from "./choices";
import { UserError } from "./errors";
import { getTexts, hashOf, type Texts } from "./explanations";
import { refuseGuest } from "./guests";
import { getDone, getTotals, newPart, type FinishedPart } from "./progress";
import { asUser, getSettings, getToday, isGuest, type Settings } from "./users";

export type QuizKind = (typeof quizSession.$inferSelect)["kind"];
type Session = typeof quizSession.$inferSelect;
type Question = typeof question.$inferSelect;

const setSize = 10;
const extraSize = 5;

/** What the browser may see before the user has answered. */
export type OpenQuestion = {
  id: string;
  type: Question["type"];
  trackId: string;
  trackTitle: string;
  tag: string;
  level: QuestionLevel;
  prompt: string;
  code?: string;
  /** Shuffled; nothing marks the right one. */
  options: string[] | null;
  /** Only once the user has asked to see it. */
  solution: Solution | null;
};

/** What it may see afterwards. */
export type Solution = {
  answer: string;
  why?: string;
  about?: string;
  example?: string;
  doc?: { title: string; url: string };
  rubric?: string[];
  /** The tutorial behind the question, if the user has read it. */
  tutorial: { id: string; title: string } | null;
  /** Written in advance for some questions. */
  simple?: string;
  walkthrough?: Walkthrough;
  breakdown?: Breakdown;
  /** There is a guided practice for this question. Its text stays on the server. */
  practice?: { questionId: string };
};

export type ScoredAnswer = {
  isCorrect: boolean;
  points: number;
  bonus: number;
  /** The question was missed before and is right now. */
  isComeback: boolean;
  returnsOn: Day | null;
  solution: Solution;
  isLast: boolean;
  /** The part of the day that this answer has finished. */
  finished: FinishedPart | null;
};

/** The user's own judgement, or the option they chose. */
export type GivenAnswer = { option: number } | { knewIt: boolean } | { ticked: number[] };

// choosing questions -------------------------------------------------------

/** All live questions as the rules see them, with the user's cards. */
async function getPool(db: Database, userId: string) {
  const rows = await db
    .select({
      id: question.id,
      trackId: question.trackId,
      topicId: question.topicId,
      tutorialId: question.tutorialId,
      type: question.type,
      level: question.level,
      createdAt: question.createdAt,
    })
    .from(question)
    .where(eq(question.status, "live"))
    .orderBy(question.id);
  const states = await getTopicStates(userId, db);
  const cards: Cards = new Map(
    (await db.select().from(reviewCard).where(eq(reviewCard.userId, userId))).map((c) => [c.questionId, c]),
  );
  const read = await db
    .select({ id: contentDone.contentId, topicId: tutorial.topicId })
    .from(contentDone)
    .innerJoin(tutorial, eq(tutorial.id, contentDone.contentId))
    .where(and(eq(contentDone.userId, userId), eq(contentDone.kind, "tutorial")));

  const questions = rows.map(({ createdAt, tutorialId, ...q }) => ({
    ...q,
    level: q.level as QuestionLevel,
    priority: states.get(q.topicId) === "priority",
    addedOn: createdAt.toISOString().slice(0, 10),
    isCovered: read.some((t) => covers(t, { tutorialId, topicId: q.topicId })),
  }));
  const covered = questions.filter((q) => q.isCovered);
  // A review needs multiple choice: some topics have open prompts only.
  return { questions, covered, canReview: covered.some((q) => q.type === "choice"), hasRead: read.length > 0, cards };
}

type Pool = Awaited<ReturnType<typeof getPool>>;

/** The daily review repeats what the user's tutorials taught. */
function reviewSet({ covered, cards }: Pool, today: Day, { level }: Settings) {
  const ids = pickReview({ questions: covered, cards, today, count: setSize, level });
  const open = ids.length ? pickOpen({ questions: covered, cards }) : undefined;
  return open ? [...ids, open] : ids;
}

function moreReview({ covered, cards }: Pool, today: Day, { level }: Settings, exclude: Set<string>) {
  const rested = covered.filter((q) => (cards.get(q.id)?.lastOn ?? "") < today);
  return pickReview({ questions: rested, cards, today, count: extraSize, exclude, level });
}

function mixSet(pool: Pool, tracks: string[], today: Day, { level }: Settings, exclude: Set<string>, count: number) {
  return pickMix({ questions: pool.questions, cards: pool.cards, tracks, today, count, exclude, level });
}

const getSession = async (db: Database, userId: string, kind: QuizKind, day: Day) =>
  (
    await db
      .select()
      .from(quizSession)
      .where(and(eq(quizSession.userId, userId), eq(quizSession.kind, kind), eq(quizSession.day, day)))
  ).at(0);

/** The questions of a session in order, with what became of them. */
const getItems = (db: Database, sessionId: string) =>
  db
    .select({
      questionId: sessionItem.questionId,
      position: sessionItem.position,
      options: sessionItem.options,
      revealedAt: sessionItem.revealedAt,
      isCorrect: answer.isCorrect,
      type: question.type,
      isDraft: eq(question.status, "draft").mapWith(Boolean),
    })
    .from(sessionItem)
    .innerJoin(question, eq(question.id, sessionItem.questionId))
    .leftJoin(answer, and(eq(answer.sessionId, sessionItem.sessionId), eq(answer.questionId, sessionItem.questionId)))
    .where(eq(sessionItem.sessionId, sessionId))
    .orderBy(asc(sessionItem.position));

type Item = Awaited<ReturnType<typeof getItems>>[number];

/** Still to be answered. A corrected question that waits for its release is left out until then. */
const isWaiting = (item: Item) => item.isCorrect === null && !item.isDraft;

const questionIds = async (db: Database, session: Session | undefined) =>
  new Set(session ? (await getItems(db, session.id)).map((i) => i.questionId) : []);

const chosenQuizTracks = async (db: Database, userId: string) =>
  (await getChosenTracks(userId, "quiz", db)).filter((t) => t.isChosen).map((t) => t.id);

/** The ids that "More" would add to a finished session. */
async function pickMore(db: Database, userId: string, session: Session, settings: Settings) {
  const pool = await getPool(db, userId);
  const own = await questionIds(db, session);
  if (session.kind === "daily") return moreReview(pool, session.day, settings, own);
  const daily = await questionIds(db, await getSession(db, userId, "daily", session.day));
  return mixSet(pool, await chosenQuizTracks(db, userId), session.day, settings, new Set([...own, ...daily]), extraSize);
}

/** The ids of a new set for today. */
async function pickSet(db: Database, userId: string, kind: QuizKind, pool: Pool, today: Day, settings: Settings) {
  if (kind === "daily") return reviewSet(pool, today, settings);
  const daily = await questionIds(db, await getSession(db, userId, "daily", today));
  const tracks = await chosenQuizTracks(db, userId);
  const ids = mixSet(pool, tracks, today, settings, daily, setSize);
  const open = pickOpen({ questions: pool.questions.filter((q) => tracks.includes(q.trackId)), cards: pool.cards });
  return ids.length && open && !daily.has(open) ? [...ids, open] : ids;
}

async function addItems(db: Database, sessionId: string, from: number, ids: string[]) {
  const rows = await db.select({ id: question.id, body: question.body }).from(question).where(inArray(question.id, ids));
  const bodies = new Map(rows.map((r) => [r.id, r.body]));
  await db.insert(sessionItem).values(
    ids.map((questionId, i) => ({ sessionId, position: from + i, questionId, options: shuffledOptions(bodies.get(questionId)!) })),
  );
}

const shuffledOptions = (body: QuestionBody) => ("wrong" in body ? shuffle([body.answer, ...body.wrong]) : null);

/** Starts today's set, or returns without a change if there is one already. */
export const startQuiz = (userId: string, kind: QuizKind, db: Database = getDb()) =>
  asUser(db, userId, async (tx) => {
    const settings = await getSettings(userId, tx);
    const today = localDay(settings.timezone);
    if (await getSession(tx, userId, kind, today)) return;
    const ids = await pickSet(tx, userId, kind, await getPool(tx, userId), today, settings);
    if (!ids.length) throw new UserError("There are no questions for your choice right now.");
    const [session] = await tx
      .insert(quizSession)
      .values({ userId, kind, day: today, mode: settings.mode, required: ids.length })
      .returning();
    await addItems(tx, session.id, 0, ids);
  });

/** Adds five questions to a set that has been answered completely. */
export const extendQuiz = (userId: string, kind: QuizKind, db: Database = getDb()) =>
  asUser(db, userId, async (tx) => {
    await refuseGuest(userId, "Guests get one set a day. The next one is ready tomorrow.", tx);
    const settings = await getSettings(userId, tx);
    const session = await getSession(tx, userId, kind, localDay(settings.timezone));
    if (!session) throw new UserError("This set belongs to another day. Start a new one.");
    const items = await getItems(tx, session.id);
    if (items.some(isWaiting)) return; // a second click
    const ids = await pickMore(tx, userId, session, settings);
    if (!ids.length) throw new UserError("There are no more questions for your choice right now.");
    await addItems(tx, session.id, items.length, ids);
    // The mode may change here only: every question so far has been answered.
    await tx.update(quizSession).set({ mode: settings.mode }).where(eq(quizSession.id, session.id));
  });

// showing ------------------------------------------------------------------

/** What the user has read and can open. */
const getReadTutorials = (db: Database, userId: string) =>
  db
    .select({ id: tutorial.id, topicId: tutorial.topicId, title: tutorial.title })
    .from(tutorial)
    .innerJoin(contentDone, and(eq(contentDone.contentId, tutorial.id), eq(contentDone.kind, "tutorial")))
    .where(and(eq(contentDone.userId, userId), eq(tutorial.status, "live")))
    .orderBy(tutorial.part);

type ReadTutorials = Awaited<ReturnType<typeof getReadTutorials>>;

/** The answers of these questions with everything that explains them, by id. */
async function getSolutions(db: Database, read: ReadTutorials, questions: Question[]) {
  const texts = await getTexts(db, "question", questions.map((q) => ({ id: q.id, hash: hashOf.question(q) })));
  return new Map(questions.map((q) => [q.id, toSolution(q, read, texts.get(q.id)!)]));
}

/** A question can move to another track and keep its version, and with it a breakdown that it should not show any more. */
const canHaveParts = (q: Question) => questionVariants(q).includes("breakdown");

function toSolution(q: Question, read: ReadTutorials, { simple, walkthrough, breakdown, guided }: Texts = {}): Solution {
  const { answer: text, why, about, example, doc } = q.body;
  const source = read.find((t) => covers(t, q));
  return {
    answer: text,
    why,
    about,
    example,
    doc,
    rubric: "rubric" in q.body ? q.body.rubric : undefined,
    tutorial: source ? { id: source.id, title: source.title } : null,
    simple,
    walkthrough,
    breakdown: canHaveParts(q) ? breakdown : undefined,
    practice: canHaveParts(q) && guided ? { questionId: q.id } : undefined,
  };
}

/**
 * The answer before the user has judged it. What explains it comes with the
 * score, except for a model answer in four parts: that is the answer itself,
 * and its simple version belongs to it (ADR 0016).
 */
async function getRevealed(db: Database, userId: string, q: Question) {
  const read = await getReadTutorials(db, userId);
  if (!canHaveParts(q)) return toSolution(q, read);
  const { breakdown, simple } = (await getTexts(db, "question", [{ id: q.id, hash: hashOf.question(q) }])).get(q.id)!;
  return toSolution(q, read, breakdown && { breakdown, simple });
}

/** The stored options, or shuffled ones of the present version if the question was corrected. */
function currentOptions(stored: string[] | null, q: Question) {
  const fresh = shuffledOptions(q.body);
  if (!fresh) return null; // an open prompt, even if it had options when the set was made
  return stored?.length === fresh.length && fresh.every((o) => stored.includes(o)) ? stored : fresh;
}

/**
 * The options as stored. If the question was corrected after the set had been
 * made, they are shuffled again, or the right answer could be missing.
 */
async function getOptions(db: Database, sessionId: string, item: { position: number; options: string[] | null }, q: Question) {
  const fresh = currentOptions(item.options, q);
  if (!fresh || fresh === item.options) return fresh;
  await db
    .update(sessionItem)
    .set({ options: fresh })
    .where(and(eq(sessionItem.sessionId, sessionId), eq(sessionItem.position, item.position)));
  return fresh;
}

/** What the question itself says, without its options. */
const shownFields = (q: Question, trackTitle: string) => ({
  id: q.id,
  type: q.type,
  trackId: q.trackId,
  trackTitle,
  tag: q.tag,
  level: q.level as QuestionLevel,
  prompt: q.prompt,
  code: q.body.code,
});

/** Missed questions with their answers, in this order. Only for questions that have been answered. */
async function getMisses(db: Database, userId: string, items: Item[]) {
  if (!items.length) return [];
  const [rows, read] = await Promise.all([
    db
      .select({ question, trackTitle: track.title })
      .from(question)
      .innerJoin(track, eq(track.id, question.trackId))
      .where(inArray(question.id, items.map((i) => i.questionId))),
    getReadTutorials(db, userId),
  ]);
  const solutions = await getSolutions(db, read, rows.map((r) => r.question));
  return items.flatMap((item) => {
    const row = rows.find((r) => r.question.id === item.questionId);
    if (!row) return [];
    const { question: q, trackTitle } = row;
    return {
      ...shownFields(q, trackTitle),
      // Whoever turned a card saw no options.
      options: item.revealedAt ? null : currentOptions(item.options, q),
      solution: solutions.get(q.id)!,
    };
  });
}

/** Where the user stands today: before, during or after the set. */
export async function getQuiz(userId: string, kind: QuizKind, db: Database = getDb()) {
  const settings = await getSettings(userId, db);
  const today = localDay(settings.timezone);
  const session = await getSession(db, userId, kind, today);
  if (!session) {
    const pool = await getPool(db, userId);
    const ids = await pickSet(db, userId, kind, pool, today, settings);
    return { status: "ready" as const, settings, available: ids.length, hasRead: pool.hasRead, canReview: pool.canReview };
  }

  const items = await getItems(db, session.id);
  const current = items.find(isWaiting);
  if (current) {
    const [row] = await db
      .select({ question, trackTitle: track.title })
      .from(question)
      .innerJoin(track, eq(track.id, question.trackId))
      .where(eq(question.id, current.questionId));
    const q = row.question;
    await db
      .update(sessionItem)
      .set({ shownAt: new Date() })
      .where(and(eq(sessionItem.sessionId, session.id), eq(sessionItem.questionId, q.id), isNull(sessionItem.shownAt)));
    const open: OpenQuestion = {
      ...shownFields(q, row.trackTitle),
      options: session.mode === "quiz" ? await getOptions(db, session.id, current, q) : null,
      solution: current.revealedAt ? await getRevealed(db, userId, q) : null,
    };
    return {
      status: "question" as const,
      sessionId: session.id,
      mode: session.mode,
      number: current.position + 1,
      total: items.length,
      quiet: settings.quiet,
      question: open,
    };
  }

  // No answer closes the set if its last open question went back to draft.
  const justFinished = session.completedAt ? null : await closeSet(db, userId, kind, today);
  const answered = items.filter((i) => i.isCorrect !== null);
  const missed = answered.filter((i) => !i.isCorrect);
  const [{ streak, pointsToday }, isLimited, misses] = await Promise.all([
    getTotals(db, userId, today),
    isGuest(userId, db),
    getMisses(db, userId, missed.filter((i) => !i.isDraft)),
  ]);
  return {
    status: "finished" as const,
    /** The part of the day that ended just now, without an answer. */
    justFinished,
    settings,
    right: answered.filter((i) => i.isCorrect).length,
    total: answered.length,
    /** An open prompt has a rhythm of its own and is not back the next day. */
    comingBack: missed.filter((i) => i.type === "choice").length,
    misses,
    pointsToday,
    streak: streak.current,
    /** Guests get one set a day, whatever is left. */
    isLimited,
    more: isLimited ? 0 : (await pickMore(db, userId, session, settings)).length,
  };
}

export type Quiz = Awaited<ReturnType<typeof getQuiz>>;

// answering ----------------------------------------------------------------

/** The session and item, if they belong to this user and still accept answers. */
async function getOwnItem(db: Database, userId: string, sessionId: string, questionId: string, today: Day) {
  const [row] = await db
    .select({ session: quizSession, item: sessionItem, question })
    .from(sessionItem)
    .innerJoin(quizSession, eq(quizSession.id, sessionItem.sessionId))
    .innerJoin(question, eq(question.id, sessionItem.questionId))
    .where(and(eq(quizSession.id, sessionId), eq(quizSession.userId, userId), eq(sessionItem.questionId, questionId)));
  if (!row) throw new UserError("This question is not part of your set.");
  if (row.question.status === "draft") throw new UserError("This question has just been corrected. Load the page again.");
  // The day after is allowed, so that midnight does not take away the last answer.
  if (row.session.day < addDays(today, -1)) throw new UserError("This set belongs to another day. Start a new one.");
  return row;
}

/** Shows the answer of a flashcard or an open prompt, before the user judges it. */
export const revealSolution = (userId: string, sessionId: string, questionId: string, db: Database = getDb()) =>
  asUser(db, userId, async (tx) => {
    const { session, item, question: q } = await getOwnItem(tx, userId, sessionId, questionId, await getToday(userId, tx));
    if (q.type === "choice" && session.mode === "quiz") throw new UserError("Choose an answer first.");
    if (!item.revealedAt)
      await tx
        .update(sessionItem)
        .set({ revealedAt: new Date() })
        .where(and(eq(sessionItem.sessionId, sessionId), eq(sessionItem.questionId, questionId)));
    return getRevealed(tx, userId, q);
  });

/** Right or wrong, and the points for it. */
function judge(
  q: Question,
  { mode, item }: { mode: Mode; item: typeof sessionItem.$inferSelect },
  given: GivenAnswer,
) {
  const level = q.level as QuestionLevel;
  if ("option" in given && q.type === "choice" && mode === "quiz") {
    const chosen = item.options?.[given.option];
    if (chosen === undefined) throw new UserError("This option does not exist.");
    if (!item.options!.includes(q.body.answer))
      throw new UserError("This question has just been corrected. Load the page again.");
    const isCorrect = chosen === q.body.answer;
    return { isCorrect, points: choicePoints(level, isCorrect, mode) };
  }
  if (!item.revealedAt) throw new UserError("Look at the answer first.");
  if ("knewIt" in given && q.type === "choice" && mode === "flash")
    return { isCorrect: given.knewIt, points: choicePoints(level, given.knewIt, mode) };
  if ("ticked" in given && "rubric" in q.body) {
    const { rubric } = q.body;
    const ticked = new Set(given.ticked);
    if ([...ticked].some((i) => rubric[i] === undefined)) throw new UserError("This point does not exist.");
    return scoreOpen(ticked.size, rubric.length);
  }
  throw new UserError("This answer does not fit the question.");
}

/**
 * Only a real first attempt counts for the leaderboard: multiple choice in quiz
 * mode, never answered before (every answer leaves a card), never looked at, and
 * given at a speed that a reader can have.
 */
async function isRanked(db: Database, userId: string, q: Question, mode: Mode, card: Card | undefined, shownAt: Date | null) {
  if (q.type !== "choice" || mode !== "quiz" || card) return false;
  const [{ revealed }] = await db
    .select({ revealed: sql<number>`count(${sessionItem.revealedAt})::int` })
    .from(sessionItem)
    .innerJoin(quizSession, eq(quizSession.id, sessionItem.sessionId))
    .where(and(eq(quizSession.userId, userId), eq(sessionItem.questionId, q.id)));
  if (revealed) return false;
  const answeredAt = new Date();
  const dayAgo = new Date(answeredAt.getTime() - 24 * 60 * 60 * 1000);
  const rankedToday = await db.$count(answer, and(eq(answer.userId, userId), answer.ranked, gt(answer.answeredAt, dayAgo)));
  return isPlausible({ shownAt, answeredAt, rankedToday });
}

/**
 * Scores one answer. Everything that follows from it is written together: the
 * answer, the card, the day and the end of the set. A repeated request gets
 * the first result again.
 */
export const submitAnswer = (
  userId: string,
  { sessionId, questionId, given }: { sessionId: string; questionId: string; given: GivenAnswer },
  db: Database = getDb(),
): Promise<ScoredAnswer> =>
  asUser(db, userId, async (tx) => {
    const today = await getToday(userId, tx);
    const { session, item, question: q } = await getOwnItem(tx, userId, sessionId, questionId, today);
    const solution = (await getSolutions(tx, await getReadTutorials(tx, userId), [q])).get(q.id)!;
    const isThisCard = and(eq(reviewCard.userId, userId), eq(reviewCard.questionId, q.id));
    const [card] = await tx.select().from(reviewCard).where(isThisCard);
    const isLastOpen = async () => !(await getItems(tx, sessionId)).some(isWaiting);

    const [first] = await tx
      .select()
      .from(answer)
      .where(and(eq(answer.sessionId, sessionId), eq(answer.questionId, questionId)));
    if (first) {
      const { isCorrect, points } = first;
      const returnsOn = card?.dueOn ?? null;
      return { isCorrect, points, bonus: 0, isComeback: false, returnsOn, solution, isLast: await isLastOpen(), finished: null };
    }

    const { isCorrect, points } = judge(q, { mode: session.mode, item }, given);
    const ranked = await isRanked(tx, userId, q, session.mode, card, item.shownAt);
    await tx.insert(answer).values({ userId, sessionId, questionId, isCorrect, points, ranked });

    const next = (q.type === "open" ? nextOpenCard : nextCard)(card, isCorrect, today);
    await tx
      .insert(reviewCard)
      .values({ userId, questionId, ...next })
      .onConflictDoUpdate({ target: [reviewCard.userId, reviewCard.questionId], set: next });

    const bonus = await finishSet(tx, session);
    const before = bonus && (await getDone(tx, userId));
    await addToDay(tx, session, { answered: 1, correct: isCorrect ? 1 : 0, points: points + (bonus?.points ?? 0) }, bonus?.done);

    return {
      isCorrect,
      points,
      bonus: bonus?.points ?? 0,
      isComeback: isCorrect && Boolean(card && card.wrongCount > 0 && card.box <= 1),
      returnsOn: next.dueOn,
      solution,
      isLast: await isLastOpen(),
      finished: before && newPart(before, await getDone(tx, userId), session.day),
    };
  });

type DayChange = Record<"answered" | "correct" | "points", number>;

const addToDay = (tx: Database, { userId, day }: Session, change: DayChange, done?: { reviewDone?: boolean; mixDone?: boolean }) =>
  tx
    .insert(dailyProgress)
    .values({ userId, day, ...change, ...done })
    .onConflictDoUpdate({
      target: [dailyProgress.userId, dailyProgress.day],
      set: {
        answered: sql`${dailyProgress.answered} + ${change.answered}`,
        correct: sql`${dailyProgress.correct} + ${change.correct}`,
        points: sql`${dailyProgress.points} + ${change.points}`,
        ...done,
      },
    });

/** Closes a set that has nothing left to ask, without an answer, and returns the part of the day this finished. A second time changes nothing. */
const closeSet = (db: Database, userId: string, kind: QuizKind, day: Day): Promise<FinishedPart | null> =>
  asUser(db, userId, async (tx) => {
    const session = await getSession(tx, userId, kind, day);
    const bonus = session && (await finishSet(tx, session));
    if (!bonus) return null;
    const before = await getDone(tx, userId);
    await addToDay(tx, session, { answered: 0, correct: 0, points: bonus.points }, bonus.done);
    return newPart(before, await getDone(tx, userId), day);
  });

/**
 * Closes the set after its last required question. Returns what that means for
 * the day. Drafts are not waited for, but at least one question was answered.
 */
async function finishSet(tx: Database, session: Session) {
  if (session.completedAt) return null;
  const items = await getItems(tx, session.id);
  if (items.slice(0, session.required).some(isWaiting) || items.every((i) => i.isCorrect === null)) return null;
  await tx.update(quizSession).set({ completedAt: new Date() }).where(eq(quizSession.id, session.id));

  const mixDone = session.kind === "mix" ? { mixDone: true } : {};
  // Until a tutorial with questions for it has been read there is no review, so mixed practice keeps the streak.
  const isReview = session.kind === "daily" || !(await getPool(tx, session.userId)).canReview;
  if (!isReview) return { points: 0, done: mixDone };
  const [day] = await tx
    .select({ reviewDone: dailyProgress.reviewDone })
    .from(dailyProgress)
    .where(and(eq(dailyProgress.userId, session.userId), eq(dailyProgress.day, session.day)));
  return { points: day?.reviewDone ? 0 : reviewBonus, done: { ...mixDone, reviewDone: true } };
}

/** How far today's sets are, from 0 to 1. */
export async function getQuizShares(userId: string, db: Database = getDb()) {
  const sets = await db
    .select({ kind: quizSession.kind, required: quizSession.required, answered: count(answer.id) })
    .from(quizSession)
    .leftJoin(answer, eq(answer.sessionId, quizSession.id))
    .where(and(eq(quizSession.userId, userId), eq(quizSession.day, await getToday(userId, db))))
    .groupBy(quizSession.id);
  const share = (kind: QuizKind) => {
    const set = sets.find((s) => s.kind === kind);
    return set ? Math.min(1, set.answered / set.required) : 0;
  };
  return { review: share("daily"), mix: share("mix") };
}

/** Whether there is a set for today, or a new one would have any questions. */
export async function hasSet(userId: string, kind: QuizKind, db: Database = getDb()) {
  const settings = await getSettings(userId, db);
  const today = localDay(settings.timezone);
  if (await getSession(db, userId, kind, today)) return true;
  return (await pickSet(db, userId, kind, await getPool(db, userId), today, settings)).length > 0;
}
