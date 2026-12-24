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
  isAvailable: (id: string) => boolean;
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
  isAvailable,
  parts = 1,
}: ContentPlan): string | undefined {
  const done = new Set(history);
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
        const ids = Array.from({ length: parts - 1 }, (_, i) => `${id}-p${i + 2}`);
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
 * The items a user will reach next that nobody has written yet, as if the user
 * finished everything on the way.
 */
export function missingNext(plan: Omit<ContentPlan, "isAvailable">, isWritten: (id: string) => boolean, steps = 12): string[] {
  const history = [...plan.history];
  const missing: string[] = [];
  for (let i = 0; i < steps; i++) {
    const id = nextContent({ ...plan, history, isAvailable: () => true });
    if (!id) break;
    if (!isWritten(id)) missing.push(id);
    history.push(id);
  }
  return missing;
}
