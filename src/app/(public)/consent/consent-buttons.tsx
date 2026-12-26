"use client";

import { useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function ConsentButtons({ query }: { query: string }) {
  const [state, setState] = useState<"idle" | "sending" | "failed">("idle");

  async function answer(accept: boolean) {
    setState("sending");
    const { data } = await authClient
      .$fetch<{ url: string }>("/oauth2/consent", { method: "POST", body: { accept, oauth_query: query } })
      .catch(() => ({ data: null }));
    if (data) window.location.assign(data.url);
    else setState("failed");
  }

  return (
    <>
      {state === "failed" && (
        <Alert variant="destructive">
          <AlertDescription>That did not work. Start again in the program that sent you here.</AlertDescription>
        </Alert>
      )}
      <div className="flex gap-2">
        <Button variant="section" size="lg" onClick={() => answer(true)} disabled={state === "sending"}>
          Allow
        </Button>
        <Button variant="outline" size="lg" onClick={() => answer(false)} disabled={state === "sending"}>
          Don’t allow
        </Button>
      </div>
    </>
  );
}
