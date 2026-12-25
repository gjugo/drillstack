"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { useHumanCheck } from "@/components/human-check";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";

const linkErrors: Record<string, string> = {
  INVALID_TOKEN: "This link has expired or was already used. Ask for a new one.",
  REGISTRATION_CLOSED: "Registration is closed for now.",
  account_not_linked: "Sign in with a link by e-mail once. After that, Google works too.",
  access_denied: "You did not finish signing in with Google.",
  EMAIL_NOT_VERIFIED: "Google has not checked this address. Use a link by e-mail.",
};

const unreachable = 0;
const sendErrors: Record<number, string> = {
  [unreachable]: "The server did not answer. Check the connection, then try again.",
  400: "This is not a complete e-mail address.",
  403: "We could not confirm that you are a person. Try again.",
  429: "Too many attempts. Try again in a few minutes, or tomorrow if that does not help.",
};
const sendError = (status: number, otherwise = "The server could not send the link. Its log says why.") =>
  sendErrors[status] ?? otherwise;

/**
 * A program that wants access sends people here first. The link then leads back
 * to its request, which Better Auth checks again from the start.
 */
function afterSignIn(params: URLSearchParams) {
  if (!params.has("client_id")) return "/home";
  const query = new URLSearchParams(params);
  // The signature is only for this page, and the sign-in it asked for is done.
  for (const name of [...query.keys()]) if (/^(sig|exp|error|ba_.*)$/.test(name)) query.delete(name);
  if (query.get("prompt") === "login") query.delete("prompt");
  return `/api/auth/oauth2/authorize?${query}`;
}

function withoutError(params: URLSearchParams) {
  const query = new URLSearchParams(params);
  query.delete("error");
  return query;
}

/** `isPrinted`: this server has no e-mail service and writes the links to the terminal. */
export function SignInForm({ hasGoogle, isPrinted, siteKey }: { hasGoogle: boolean; isPrinted: boolean; siteKey?: string }) {
  const params = useSearchParams();
  const linkError = params.get("error");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [failure, setFailure] = useState<string>();
  const { isReady, widget, spend } = useHumanCheck(siteKey);

  const targets = {
    callbackURL: afterSignIn(params),
    errorCallbackURL: params.has("client_id") ? `/sign-in?${withoutError(params)}` : "/sign-in",
  };

  async function continueWithGoogle() {
    setState("sending");
    const { error } = await authClient.signIn
      .social({ provider: "google", ...targets })
      .catch(() => ({ error: { status: unreachable } }));
    setFailure(error ? sendError(error.status, "Google sign-in did not start. Use a link by e-mail.") : undefined);
    // Without an error the browser is on its way to Google. "Back" shows the page as it was left, so it must stay usable.
    setState("idle");
  }

  async function submit(form: FormData) {
    setState("sending");
    const { error } = await authClient.signIn
      .magicLink({ email: String(form.get("email")), ...targets }, { headers: spend() })
      .catch(() => ({ error: { status: unreachable } }));
    setFailure(error ? sendError(error.status) : undefined);
    setState(error ? "idle" : "sent");
  }

  if (state === "sent")
    return (
      <div className="flex flex-col gap-4">
        <Alert role="status">
          <AlertDescription>
            If this address has access, a sign-in link is on its way. It is valid for 5 minutes.{" "}
            {isPrinted ? "This server prints it in the terminal." : "Look in the spam folder too."}
          </AlertDescription>
        </Alert>
        <Button variant="outline" onClick={() => setState("idle")}>
          Send another link
        </Button>
      </div>
    );

  const message =
    failure ??
    (linkError && (linkErrors[linkError] ?? "Signing in did not work. Ask for a new link."));

  return (
    <>
      {params.has("deleted") && (
        <Alert role="status">
          <AlertDescription>Your account and everything in it was deleted.</AlertDescription>
        </Alert>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit(new FormData(event.currentTarget));
        }}
        className="flex flex-col gap-4"
      >
        {message && (
          <Alert variant="destructive">
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        )}
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">E-mail</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        {widget}
        <Button type="submit" disabled={!isReady || state === "sending"}>
          {state === "sending" ? "Sending…" : "Send sign-in link"}
        </Button>
        {hasGoogle && (
          <Button type="button" variant="outline" disabled={state === "sending"} onClick={continueWithGoogle}>
            Continue with Google
          </Button>
        )}
      </form>
    </>
  );
}
