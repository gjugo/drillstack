import { existsSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

// The old app is not in the repository, so tests that need it run on the owner's computer only.
const file = "reference/interview-drill.html";
export const hasOldApp = existsSync(file);

/** The original rules (object L) from the reference HTML. */
export function oldRules<T>() {
  const html = readFileSync(file, "utf8");
  const start = html.indexOf("const L={");
  const end = html.indexOf("if(typeof module", start);
  if (start < 0 || end < 0) throw new Error("The rules were not found in the old app.");
  return runInNewContext(`${html.slice(start, end)};L`) as T;
}

/** Repeatable random numbers, so that both versions shuffle alike. */
export function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
