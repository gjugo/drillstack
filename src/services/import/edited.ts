import { and, inArray } from "drizzle-orm";

import type { ContentType } from "@/config/settings";
import { contentImport } from "@/db/schema";

import type { Tx } from "./ids";

/** The tool that writes each type. The log has these names, so a new name needs the old one here too. */
export const saveTools = {
  question: "save_questions",
  tutorial: "save_tutorial",
  code: "save_code_example",
  design: "save_system_design",
  explanation: "save_explanations",
} satisfies Record<ContentType, string>;

/**
 * Tells whether an item was written or corrected through the tools. The log
 * knows, so its rows must stay for as long as exports are imported.
 */
export async function loadEdited(tx: Tx) {
  const rows = await tx
    .selectDistinct({ tool: contentImport.tool, id: contentImport.contentId })
    .from(contentImport)
    .where(and(inArray(contentImport.tool, Object.values(saveTools)), inArray(contentImport.result, ["created", "updated"])));
  const edited = new Set(rows.map((row) => `${row.tool}/${row.id}`));
  return (type: ContentType, id: string) => edited.has(`${saveTools[type]}/${id}`);
}
