import { anonymousClient, magicLinkClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({ plugins: [anonymousClient(), magicLinkClient()] });

const unreachable = 0;

/** What went wrong with every kind of sign-in, by the status of the answer. */
export const commonErrors: Record<number, string> = {
  [unreachable]: "The server did not answer. Check the connection, then try again.",
  403: "We could not confirm that you are a person. Try again.",
};

/** The status of a failed request, or undefined if it worked. */
export const failureOf = (request: Promise<{ error: { status: number } | null }>) =>
  request.then(
    ({ error }) => error?.status,
    () => unreachable,
  );
