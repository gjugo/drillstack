import type { Day } from "./day";

type Finished = { id: string; doneOn: Day };

/**
 * What somebody may read of one kind of content today. An account reads what
 * it likes. A guest finishes one item a day and opens only that one, and what
 * they have finished before.
 */
export function allowance({ isGuest, history, today, next }: { isGuest: boolean; history: Finished[]; today: Day; next: string | undefined }) {
  const isUsedUp = isGuest && history.some((h) => h.doneOn === today);
  const following = isUsedUp ? undefined : next;
  return {
    /** Nothing more until tomorrow. */
    isUsedUp,
    next: following,
    isOpen: (id: string) => !isGuest || id === following || history.some((h) => h.id === id),
  };
}
