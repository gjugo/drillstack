import { isSolid } from "./scoring";

/** The rules of a guided design practice: one open design question, worked through like in an interview. */

export const phaseIds = ["requirements", "data", "interfaces", "design", "deep"] as const;
export type PhaseId = (typeof phaseIds)[number];

/** Suggested times. Nobody is stopped when they are over. */
export const phaseMinutes: Record<PhaseId, number> = { requirements: 5, data: 5, interfaces: 5, design: 15, deep: 10 };

/** What an interviewer expects from whom, from the bottom up. Not the levels of the settings, which end at senior. */
export const bars = ["mid", "senior", "staff"] as const;
export type Bar = (typeof bars)[number];

export type Point = { text: string; level: Bar };
/** A phase as the reader judged it. It keeps the points themselves, so that a later correction leaves it as it was. */
export type ScoredPhase = { id: PhaseId; seconds: number; points: (Point & { isCovered: boolean })[] };

export const minutesOf = (ids: PhaseId[]) => ids.reduce((sum, id) => sum + phaseMinutes[id], 0);

/** What is stored about a phase. The points are there once the reader has seen the answer. */
export type PhaseState = { notes: string; seconds: number; points?: ScoredPhase["points"]; isScored?: boolean };
export type PhaseStates = Partial<Record<PhaseId, PhaseState>>;

export const scoredPhases = (states: PhaseStates): ScoredPhase[] =>
  phaseIds.flatMap((id) => {
    const state = states[id];
    return state?.points && state.isScored ? { id, seconds: state.seconds, points: state.points } : [];
  });

/** The phases that a text has, in the order of an interview. Not every question has interfaces to design. */
export const phasesOf = (phases: Partial<Record<PhaseId, unknown>>) => phaseIds.filter((id) => phases[id] !== undefined);

/** The first phase that is not scored yet, or null when all are. */
export const phaseToDo = (phases: Partial<Record<PhaseId, unknown>>, states: PhaseStates) => phasesOf(phases).find((id) => !states[id]?.isScored) ?? null;

const count = (points: ScoredPhase["points"]) => ({ covered: points.filter((p) => p.isCovered).length, total: points.length });

/** What a finished practice says, by the reader's own judgement. */
export function makeReport(phases: ScoredPhase[]) {
  const all = phases.flatMap((phase) => phase.points);
  const levels = bars.map((level) => ({ level, ...count(all.filter((p) => p.level === level)) })).filter((l) => l.total > 0);
  const gap = levels.findIndex((l) => !isSolid(l.covered, l.total));
  const solid = gap < 0 ? levels : levels.slice(0, gap);
  const missedOf = (points: ScoredPhase["points"]) => points.filter((p) => !p.isCovered).map(({ text, level }) => ({ text, level }));
  return {
    ...count(all),
    seconds: phases.reduce((sum, phase) => sum + phase.seconds, 0),
    levels,
    /** The highest level that was reached together with all below it. */
    reached: solid.at(-1)?.level ?? null,
    phases: phases.map(({ id, seconds, points }) => ({
      id,
      seconds,
      ...count(points),
      missed: missedOf(points),
    })),
    /** What to learn first: a gap in the basics counts more than one further up. */
    next: missedOf(all).sort((a, b) => bars.indexOf(a.level) - bars.indexOf(b.level)).slice(0, 3),
  };
}

export type Report = ReturnType<typeof makeReport>;

/** Where most is missing over several practices, or null if nothing is. */
export function weakestPhase(practices: ScoredPhase[][]): PhaseId | null {
  let weakest: { id: PhaseId; share: number } | null = null;
  for (const id of phaseIds) {
    const { covered, total } = count(practices.flat().filter((phase) => phase.id === id).flatMap((phase) => phase.points));
    const share = total ? covered / total : 1;
    if (share < (weakest?.share ?? 1)) weakest = { id, share };
  }
  return weakest?.id ?? null;
}
