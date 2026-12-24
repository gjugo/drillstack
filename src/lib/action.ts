import type { z } from "zod";

import { UserError } from "@/services/errors";
import { countUse } from "@/services/limits";

import { requireUser } from "./session";

type User = Awaited<ReturnType<typeof requireUser>>;
export type ActionResult<T> = { data: T; error?: undefined } | { error: string };

/** Checks the login, the limit and the input, and turns expected problems into a message. */
export async function runAction<S extends z.ZodType, T>(
  schema: S,
  input: unknown,
  change: (user: User, input: z.output<S>) => Promise<T>,
): Promise<ActionResult<T>> {
  const user = await requireUser();
  if (!(await countUse("action", user.id)).allowed) return { error: "That was a lot at once. Wait a minute, then go on." };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: "This request was not understood. Load the page again." };
  try {
    return { data: await change(user, parsed.data) };
  } catch (error) {
    if (error instanceof UserError) return { error: error.message };
    throw error;
  }
}
