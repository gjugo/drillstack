import type { Instrumentation } from "next";

/**
 * Next.js has already written the error to the log. In production the admin
 * hears about it too, while the visitor gets the answer without waiting for it.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, { method }, { routePath }) => {
  if (process.env.NEXT_RUNTIME === "edge" || process.env.VERCEL_ENV !== "production") return;
  const [{ waitUntil }, { reportError }] = await Promise.all([import("@vercel/functions"), import("@/services/error-report")]);
  waitUntil(
    reportError({ error, method, route: routePath }).catch((failure) =>
      // Without a database this fails as well; the check from outside notices that.
      console.error("An error could not be reported.", failure instanceof Error ? failure.name : ""),
    ),
  );
};
