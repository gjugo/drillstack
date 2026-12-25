import { connection } from "next/server";
import { Suspense } from "react";

import { LinkButton } from "@/components/link-button";
import { TextLink } from "@/components/text";
import { env } from "@/config/env";
import { site } from "@/config/site";

export default function LandingPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 p-6">
      <h1 className="text-4xl font-semibold tracking-tight">{site.name}</h1>
      <p className="text-lg text-muted-foreground">{site.tagline}</p>
      <div className="flex flex-wrap gap-3">
        <Suspense>
          <TryButton />
        </Suspense>
        <LinkButton href="/sign-in">Sign in</LinkButton>
        <LinkButton href="/styleguide" variant="outline">
          Style guide
        </LinkButton>
      </div>
      <TextLink href="/privacy" className="self-start text-sm">
        Privacy
      </TextLink>
    </main>
  );
}

/** Read for each request: the setting may change without a new build. */
async function TryButton() {
  await connection();
  return env().GUESTS === "open" ? <LinkButton href="/try">Try it without an account</LinkButton> : null;
}
