"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { contentTypes, type ContentType } from "@/config/settings";
import { anyId as id } from "@/content/common";
import { runAction } from "@/lib/action";
import { expireSaved } from "@/lib/cached";
import { releaseContent, retireContent } from "@/services/authoring";
import { UserError } from "@/services/errors";
import { invite, removeInvitation } from "@/services/invitations";
import { resolveReports } from "@/services/reports";

/** Like every action, but only for admins. The page is not the guard: anyone can send a request. */
async function runAdmin<S extends z.ZodType>(schema: S, input: unknown, change: (input: z.output<S>) => Promise<void>) {
  const result = await runAction(schema, input, async (user, input) => {
    if (user.role !== "admin") throw new UserError("Only an admin can do this.");
    await change(input);
  });
  refresh();
  return result;
}

/** "Release all" sends every draft of a type, so their number has no limit here. */
const releaseInput = z.object({ type: z.enum(contentTypes), ids: z.array(id).min(1) });

export async function releaseAction(input: z.input<typeof releaseInput>) {
  return runAdmin(releaseInput, input, async ({ type, ids }) => expireSaved(await releaseContent(type, ids)));
}

const hideInput = z.object({ type: z.enum(contentTypes), id });

export async function hideAction(input: { type: ContentType; id: string }) {
  return runAdmin(hideInput, input, async ({ type, id }) =>
    expireSaved(await retireContent(type, id, { reason: "by the admin", tool: "admin" })),
  );
}

export async function resolveReportsAction(input: { questionId: string }) {
  return runAdmin(z.object({ questionId: id }), input, ({ questionId }) => resolveReports(questionId));
}

/** Whether it is an address is checked where the invitation is made, with a message of its own. */
const invitationInput = z.object({ email: z.string().max(320) });

export async function inviteAction(input: z.input<typeof invitationInput>) {
  return runAdmin(invitationInput, input, ({ email }) => invite(email));
}

export async function removeInvitationAction(input: z.input<typeof invitationInput>) {
  return runAdmin(invitationInput, input, ({ email }) => removeInvitation(email));
}

class TestError extends Error {
  name = "TestError";
}

/** Fails on purpose, to see whether errors of the server reach the admin by e-mail. */
export async function testErrorAction() {
  return runAdmin(z.undefined(), undefined, async () => {
    throw new TestError("An admin asked for this error.");
  });
}
