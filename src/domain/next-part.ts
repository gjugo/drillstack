import { sections, type SectionId } from "@/config/sections";

/** How far a part of the day is, from 0 to 1, and whether there is anything to do in it. */
export type PartState = { share: number; isReady: boolean };

/** How many parts of the day are done or can be done. A part without anything to do does not count. */
export const countParts = (parts: Record<SectionId, PartState>) => sections.filter(({ id }) => parts[id].isReady || parts[id].share === 1).length;

/** The part to go on with: one that was started, or else the first that is open and has something to do. */
export function nextPart(parts: Record<SectionId, PartState>): SectionId | null {
  const open = sections.map(({ id }) => id).filter((id) => parts[id].isReady && parts[id].share < 1);
  return open.find((id) => parts[id].share > 0) ?? open[0] ?? null;
}
