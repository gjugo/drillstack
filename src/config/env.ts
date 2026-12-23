import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.url(),
  BETTER_AUTH_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  ADMIN_EMAIL: z.email("set ADMIN_EMAIL in .env.local"),
});

let cached: z.infer<typeof schema> | undefined;

/** Read on first use, not on import, so that `next build` needs no secrets. */
export function env() {
  if (cached) return cached;
  const result = schema.safeParse(process.env);
  if (!result.success)
    throw new Error(`Environment: ${z.prettifyError(result.error)}`);
  return (cached = result.data);
}
