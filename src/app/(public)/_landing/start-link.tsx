import { connection } from "next/server";
import { Suspense } from "react";

import { LinkButton } from "@/components/link-button";
import { env } from "@/config/env";

/** Read for each request: the setting may change without a new build. */
async function guestsAreWelcome() {
  await connection();
  return env().GUESTS === "open";
}

type Props = { label: string; variant: "section" | "paper" };

/** Leads to the guest start, or to the sign-in page while that is closed. */
export function StartLink(props: Props) {
  return (
    // as high as a button of size "cell", so that nothing moves when it arrives
    <div className="min-h-14 lg:min-h-[max(3.5rem,calc(var(--cell)*1.5))]">
      <Suspense>
        <Start {...props} />
      </Suspense>
    </div>
  );
}

async function Start({ label, variant }: Props) {
  const isOpen = await guestsAreWelcome();
  return (
    <LinkButton href={isOpen ? "/try" : "/sign-in"} variant={variant} size="cell">
      {isOpen ? label : "Sign in to start"}
    </LinkButton>
  );
}

/** What a guest gets; nothing while guests are not welcome. */
export function GuestTerms({ className }: { className?: string }) {
  return (
    <Suspense>
      <Terms className={className} />
    </Suspense>
  );
}

async function Terms({ className }: { className?: string }) {
  if (!(await guestsAreWelcome())) return null;
  return (
    <p className={className}>
      As a guest you get one of everything a day. Your progress stays in this browser and is gone after 7 days without a visit.
    </p>
  );
}
