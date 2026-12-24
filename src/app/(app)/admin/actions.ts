"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { contentTypes, type ContentType } from "@/config/settings";
import { runAction } from "@/lib/action";
import { expireSaved } from "@/lib/cached";
import { releaseContent, retireContent } from "@/services/authoring";
import { UserError } from "@/services/errors";
import { resolveReports } from "@/services/reports";
import { isAdmin } from "@/services/users";

const id = z.string().min(1).max(200);

/** Like every action, but only for admins. The page is not the guard: anyone can send a request. */
async function runAdmin<S extends z.ZodType>(schema: S, input: unknown, change: (input: z.output<S>) => Promise<void>) {
  const result = await runAction(schema, input, async (userId, input) => {
    if (!(await isAdmin(userId))) throw new UserError("Only an admin can do this.");
    await change(input);
  });
  refresh();
  return result;
}

const releaseInput = z.object({ type: z.enum(contentTypes), ids: z.array(id).min(1).max(500) });

export async function releaseAction(input: z.input<typeof releaseInput>) {
  return runAdmin(releaseInput, input, async ({ type, ids }) => expireSaved(await releaseContent(type, ids)));
}

const hideInput = z.object({ type: z.enum(contentTypes), id });

/** A hidden question needs no answer to its reports. */
export async function hideAction(input: { type: ContentType; id: string }) {
  return runAdmin(hideInput, input, async ({ type, id }) => {
    expireSaved(await retireContent(type, id, "by the admin", undefined, "admin"));
    if (type === "question") await resolveReports(id);
  });
}

export async function resolveReportsAction(input: { questionId: string }) {
  return runAdmin(z.object({ questionId: id }), input, ({ questionId }) => resolveReports(questionId));
}
