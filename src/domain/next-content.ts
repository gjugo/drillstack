import { makeTutorialId } from "@/content/tutorial";

/** 'java-17-p2' is part 2 of topic 'java-17', which belongs to track 'java'. */
const topicOf = (id: string) => id.replace(/-p\d+$/, "");
const trackOf = (id: string) => topicOf(id).replace(/-\d+$/, "");
const isExtraPart = (id: string) => id !== topicOf(id);

export type ContentPlan = {
  /** Chosen tracks. They take turns. */
  tracks: string[];
  /** Topics per track in reading order. For lessons the lessons themselves. */
  topics: ReadonlyMap<string, string[]>;
  off?: ReadonlySet<string>;
  priority?: ReadonlySet<string>;
  /** Finished items, oldest first. */
  history: string[];
  /** Items that were taken away again. They count as finished, or the parts after them would never come. */
  hidden?: ReadonlySet<string>;
  /** Priority topics continue with extra parts up to this number. */
  parts?: number;
};

/**
 * The next tutorial or lesson. Priority topics lead and get extra parts; at
 * least every second item comes from them while any are left.
 */
export function nextContent({
  tracks,
  topics,
  off = new Set(),
  priority = new Set(),
  history,
  hidden = new Set(),
  isAvailable,
  parts = 1,
}: ContentPlan & { isAvailable: (id: string) => boolean }): string | undefined {
  const done = new Set([...history, ...hidden]);
  const last = history.at(-1) ?? "";
  const isFree = (id: string) => !done.has(id) && isAvailable(id);

  function candidates(track: string) {
    const first: string[] = []; // priority topics not started
    const extra: string[] = []; // the next part of priority topics
    const regular: string[] = [];
    for (const id of topics.get(track) ?? []) {
      if (off.has(id)) continue;
      if (!priority.has(id)) regular.push(id);
      else if (!done.has(id)) first.push(id);
      else {
        const ids = Array.from({ length: parts - 1 }, (_, i) => makeTutorialId(id, i + 2));
        extra.push(...ids.filter((part) => !done.has(part)).slice(0, 1));
      }
    }
    const pick = (ids: string[]) => ids.find(isFree);
    return { first: pick(first), extra: pick(extra), regular: pick(regular) };
  }

  /** The tracks, starting after the one that had the last item of this kind. */
  function inTurn(fromPriority: boolean) {
    const previous = history.findLast((id) => priority.has(topicOf(id)) === fromPriority);
    const start = previous ? tracks.indexOf(trackOf(previous)) + 1 : 0;
    return [...tracks.slice(start), ...tracks.slice(0, start)];
  }

  if (!priority.has(topicOf(last)))
    for (const track of inTurn(true)) {
      const { first, extra } = candidates(track);
      if (first ?? extra) return first ?? extra;
    }
  for (const track of inTurn(false)) {
    const { first, extra, regular } = candidates(track);
    const id = first ?? (isExtraPart(last) ? (regular ?? extra) : (extra ?? regular));
    if (id) return id;
  }
}

/**
 * The next tutorial. A newcomer comes to learn first and then be asked about it,
 * so until one with questions has been read, those lead. A star is the user's
 * own choice and goes before that.
 */
export function nextTutorial({ isWritten, isReviewable, ...plan }: ContentPlan & { isWritten: (id: string) => boolean; isReviewable: (id: string) => boolean }) {
  const first = plan.history.some(isReviewable) ? undefined : nextContent({ ...plan, isAvailable: (id) => isWritten(id) && isReviewable(id) });
  const usual = nextContent({ ...plan, isAvailable: isWritten });
  const isStarred = (id: string | undefined) => id !== undefined && Boolean(plan.priority?.has(topicOf(id)));
  return isStarred(usual) && !isStarred(first) ? usual : (first ?? usual);
}

/** The items a user will reach next, written or not, as if they finished each one on the way. */
export function upcoming(plan: ContentPlan, steps = 12): string[] {
  const history = [...plan.history];
  const ids: string[] = [];
  while (ids.length < steps) {
    const id = nextContent({ ...plan, history, isAvailable: () => true });
    if (!id) break;
    ids.push(id);
    history.push(id);
  }
  return ids;
}

/** Joins what several users reach next. The items that most of them wait for lead. */
export function mostWanted(perUser: string[][]): string[] {
  const waiting = new Map<string, number>();
  for (const id of perUser.flat()) waiting.set(id, (waiting.get(id) ?? 0) + 1);
  return [...waiting].sort(([, a], [, b]) => b - a).map(([id]) => id);
}

/** Items of the first group, then of the next ones, then the rest in its own order. Each says why it is there. */
export function ranked<T extends { id: string }>(
  groups: { ids: Iterable<string>; reason: string }[],
  rest: T[],
  find: (key: string) => T | undefined,
  limit: number,
  keyOf = (item: T) => item.id,
) {
  const found = new Map<string, T & { reason: string }>();
  const add = (item: T | undefined, reason: string) => {
    if (item && !found.has(keyOf(item))) found.set(keyOf(item), { ...item, reason });
  };
  for (const { ids, reason } of groups) for (const id of ids) add(find(id), reason);
  for (const item of rest) add(item, "next in the list");
  return [...found.values()].slice(0, limit);
}
