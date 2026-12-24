"use client";

import { Page, PageTitle } from "@/components/page";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Page className="items-start gap-4">
      <PageTitle>This did not work</PageTitle>
      <p className="text-muted-foreground">Your progress up to here is saved. The log of the server says what happened.</p>
      <Button onClick={() => retry()}>Try again</Button>
    </Page>
  );
}
