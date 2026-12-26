import type { Level } from "@/config/settings";

import { addDays, type Day } from "./day";
import { shuffle, type Random } from "./random";
import type { QuestionLevel } from "./scoring";

/** What the rules need to know about a question. */
export type Candidate = {
  id: string;
  trackId: string;
  topicId: string;
  type: "choice" | "open";
  level: QuestionLevel;
  /** Belongs to a topic the user has marked as priority. */
  priority: boolean;
  addedOn: Day;
};

/** What the user already knows about a question: a card in a box. */
export type Card = {
  box: number;
  dueOn: Day | null;
  rightCount: number;
  wrongCount: number;
  lastOn: Day;
};

export type Cards = ReadonlyMap<string, Card>;

type Pick = {
  questions: Candidate[];
  cards: Cards;
  today: Day;
  count: number;
  exclude?: ReadonlySet<string>;
  level: Level;
  random?: Random;
};

const targetLevel: Record<Level, QuestionLevel> = { junior: 1, mid: 2, senior: 3 };
const distanceTo = (level: Level) => (q: Candidate) => Math.abs(q.level - targetLevel[level]);
const compare = (a?: string | null, b?: string | null) =>
  (a ?? "") < (b ?? "") ? -1 : (a ?? "") > (b ?? "") ? 1 : 0;

/** Days until a right answer returns, per box. A wrong one returns the next day. */
const daysInBox: Record<number, number> = { 2: 3, 3: 7, 4: 21, 5: 60 };

/** Spaced repetition. A first right answer goes straight to box 3. */
export function nextCard(card: Card | undefined, isCorrect: boolean, today: Day): Card {
  const { rightCount = 0, wrongCount = 0 } = card ?? {};
  if (!isCorrect)
    return { box: 1, dueOn: addDays(today, 1), rightCount, wrongCount: wrongCount + 1, lastOn: today };
  const box = card ? Math.min(5, card.box + 1) : 3;
  return { box, dueOn: addDays(today, daysInBox[box]), rightCount: rightCount + 1, wrongCount, lastOn: today };
}

/** Open prompts take turns instead of falling due. */
export function nextOpenCard(card: Card | undefined, isCorrect: boolean, today: Day): Card {
  const { rightCount = 0, wrongCount = 0 } = card ?? {};
  return {
    box: 4,
    dueOn: null,
    rightCount: rightCount + (isCorrect ? 1 : 0),
    wrongCount: wrongCount + (isCorrect ? 0 : 1),
    lastOn: today,
  };
}

/** Appends items until the list is long enough. */
function fill(list: Candidate[], items: Candidate[], count: number) {
  for (const item of items) {
    if (list.length >= count) return;
    list.push(item);
  }
}

/** Takes one from each list in turn, until there are enough or all are empty. */
function takeTurns(list: Candidate[], sources: Candidate[][], count: number) {
  for (let any = true; any && list.length < count; ) {
    any = false;
    for (const source of sources) {
      if (!source.length || list.length >= count) continue;
      list.push(source.shift()!);
      any = true;
    }
  }
}

function groupBy(questions: Candidate[], key: (q: Candidate) => string) {
  const groups = new Map<string, Candidate[]>();
  for (const q of questions) groups.set(key(q), [...(groups.get(key(q)) ?? []), q]);
  return groups;
}

/**
 * Mixed practice: up to half are due cards, the rest new questions, with the
 * chosen tracks taking turns, then what was answered longest ago.
 */
export function pickMix({ questions, cards, today, count, exclude, level, random, tracks }: Pick & { tracks: string[] }) {
  const distance = distanceTo(level);
  const isDue = (q: Candidate) => {
    const dueOn = cards.get(q.id)?.dueOn;
    return Boolean(dueOn && dueOn <= today && distance(q) <= 1);
  };
  const pool = questions.filter((q) => q.type === "choice" && tracks.includes(q.trackId) && !exclude?.has(q.id));
  const fresh = groupBy(pool.filter((q) => !cards.has(q.id)), (q) => q.trackId);
  const seen = pool.filter((q) => cards.has(q.id));
  const due = seen.filter(isDue).sort((a, b) => compare(cards.get(a.id)!.dueOn, cards.get(b.id)!.dueOn));
  const rest = seen
    .filter((q) => !isDue(q))
    .sort((a, b) => distance(a) - distance(b) || compare(cards.get(a.id)!.lastOn, cards.get(b.id)!.lastOn));

  const half = Math.ceil(count / 2);
  const picked = due.slice(0, half);
  const newest = (a: Candidate, b: Candidate) =>
    distance(a) - distance(b) || Number(b.priority) - Number(a.priority) || compare(b.addedOn, a.addedOn);
  takeTurns(
    picked,
    shuffle(tracks, random).map((track) => shuffle(fresh.get(track) ?? [], random).sort(newest)),
    count,
  );
  fill(picked, due.slice(half), count);
  fill(picked, rest, count);
  return shuffle(picked, random).map((q) => q.id);
}

/**
 * The daily review. `questions` holds only what the user has read a tutorial
 * about. Up to 60 % are due cards; then new questions with the topics taking
 * turns, priority topics first; then old ones to refresh.
 */
export function pickReview({ questions, cards, today, count, exclude, level, random }: Pick) {
  const distance = distanceTo(level);
  const pool = questions.filter((q) => q.type === "choice" && !exclude?.has(q.id));
  const practised = new Set(questions.filter((q) => cards.has(q.id)).map((q) => q.topicId));
  const fresh = groupBy(pool.filter((q) => !cards.has(q.id)), (q) => q.topicId);
  const seen = pool.filter((q) => cards.has(q.id)).map((q) => ({ q, card: cards.get(q.id)! }));
  const isDue = ({ card }: { card: Card }) => Boolean(card.dueOn && card.dueOn <= today);
  const due = seen.filter(isDue).sort((a, b) => compare(a.card.dueOn, b.card.dueOn)).map(({ q }) => q);
  const old = seen
    .filter((s) => !isDue(s) && s.card.lastOn < today)
    .sort((a, b) => compare(a.card.lastOn, b.card.lastOn));

  const most = Math.ceil(count * 0.6);
  const picked = due.slice(0, most);
  const rank = ([topicId, list]: [string, Candidate[]]) =>
    (list.some((q) => q.priority) ? 2 : 0) + (practised.has(topicId) ? 0 : 1);
  takeTurns(
    picked,
    shuffle([...fresh], random)
      .sort((a, b) => rank(b) - rank(a))
      .map(([, list]) => shuffle(list, random).sort((a, b) => distance(a) - distance(b))),
    count,
  );
  fill(picked, due.slice(most), count);
  // Old ones need three days of rest, unless the set would be very short.
  const rested = addDays(today, -3);
  for (const { q, card } of old)
    if (picked.length < count && (card.lastOn <= rested || picked.length < Math.min(5, count))) picked.push(q);
  return shuffle(picked, random).map((q) => q.id);
}

/** One open prompt: a new one if there is any, else the one answered longest ago. */
export function pickOpen({ questions, cards, exclude, random }: Omit<Pick, "today" | "count" | "level">) {
  const open = shuffle(questions.filter((q) => q.type === "open" && !exclude?.has(q.id)), random);
  const unseen = open.find((q) => !cards.has(q.id));
  if (unseen) return unseen.id;
  return open.sort((a, b) => compare(cards.get(a.id)!.lastOn, cards.get(b.id)!.lastOn)).at(0)?.id;
}

/** Whether a tutorial teaches what a question asks: its own questions, or general ones about its topic. */
export const covers = (tutorial: { id: string; topicId: string }, question: { tutorialId: string | null; topicId: string }) =>
  question.tutorialId ? question.tutorialId === tutorial.id : question.topicId === tutorial.topicId;
