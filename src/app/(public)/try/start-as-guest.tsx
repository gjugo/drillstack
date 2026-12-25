"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { useHumanCheck } from "@/components/human-check";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

const unreachable = 0;
const signedInAlready = 409;
const errors: Record<number, string> = {
  [unreachable]: "The server did not answer. Check the connection, then try again.",
  403: "We could not confirm that you are a person. Try again.",
  429: "Too many guests came from your network today. Try again tomorrow.",
};

export function StartAsGuest({ siteKey }: { siteKey?: string }) {
  const router = useRouter();
  const { isReady, widget, spend } = useHumanCheck(siteKey);
  const [isStarting, setIsStarting] = useState(false);
  const [failure, setFailure] = useState<string>();

  async function start() {
    setIsStarting(true);
    const { error } = await authClient.signIn
      .anonymous({ fetchOptions: { headers: spend() } })
      .catch(() => ({ error: { status: unreachable } }));
    if (!error || error.status === signedInAlready) return router.push("/home");
    setFailure(errors[error.status] ?? "That did not work. Try again in a moment.");
    setIsStarting(false);
  }

  return (
    <>
      {failure && (
        <Alert variant="destructive">
          <AlertDescription>{failure}</AlertDescription>
        </Alert>
      )}
      {widget}
      <Button size="lg" disabled={!isReady || isStarting} onClick={() => void start()}>
        {isStarting ? "Starting…" : "Start as a guest"}
      </Button>
    </>
  );
}
