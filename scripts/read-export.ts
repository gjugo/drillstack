import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import type { ContentExport, Document } from "../src/services/import/content";
import type { ProgressExport } from "../src/services/import/progress";

const readJson = (file: string): unknown => JSON.parse(readFileSync(file, "utf8"));

function readFolder(folder: string): Document[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) => ({ name: file.slice(0, -".json".length), data: readJson(join(folder, file)) }));
}

/** The shared content. `walks` stays out until the live AI features. */
export const readContent = (dir: string): ContentExport => ({
  syllabus: readFolder(join(dir, "syllabus")),
  tutorials: readFolder(join(dir, "tutorials")),
  packs: readFolder(join(dir, "packs")),
  code: readFolder(join(dir, "code")),
  arch: readFolder(join(dir, "arch")),
});

/** Personal, so missing on a fresh checkout. */
export function readProgress(dir: string): ProgressExport | undefined {
  const profile = join(dir, "progress", "profile.json");
  if (!existsSync(profile)) return undefined;
  return { cards: readFolder(join(dir, "cards")), profile: readJson(profile) };
}
