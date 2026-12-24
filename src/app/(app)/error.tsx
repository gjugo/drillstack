"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col items-start gap-4 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold tracking-tight">This did not work</h1>
      <p className="text-muted-foreground">Your progress up to here is saved. The log of the server says what happened.</p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
