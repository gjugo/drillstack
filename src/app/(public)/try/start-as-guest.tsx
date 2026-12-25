"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { useHumanCheck } from "@/components/human-check";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { authClient, commonErrors, failureOf } from "@/lib/auth-client";

const signedInAlready = 409;
const errors: Record<number, string> = {
  ...commonErrors,
  429: "Too many guests came from your network today. Try again tomorrow.",
};

export function StartAsGuest({ siteKey }: { siteKey?: string }) {
  const router = useRouter();
  const { isReady, widget, spend } = useHumanCheck(siteKey);
  const [isStarting, setIsStarting] = useState(false);
  const [failure, setFailure] = useState<string>();

  async function start() {
    setIsStarting(true);
    const status = await failureOf(authClient.signIn.anonymous({ fetchOptions: { headers: spend() } }));
    if (status === undefined || status === signedInAlready) return router.push("/home");
    setFailure(errors[status] ?? "That did not work. Try again in a moment.");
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
