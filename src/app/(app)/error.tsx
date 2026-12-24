"use client";

import { Page, PageTitle } from "@/components/page";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <Page className="items-start gap-4">
      <PageTitle>This did not work</PageTitle>
      <p className="text-muted-foreground">Your progress up to here is saved. The log of the server says what happened.</p>
      <Button onClick={reset}>Try again</Button>
    </Page>
  );
}
