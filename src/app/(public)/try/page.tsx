import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { Gate } from "@/components/gate";
import { TextLink } from "@/components/text";
import { env } from "@/config/env";
import { site } from "@/config/site";

import { StartAsGuest } from "./start-as-guest";

export const metadata: Metadata = { title: "Try it" };

export default function TryPage() {
  return (
    <Gate title={`Try ${site.name} without an account`} about="You get a name from us and start right away.">
      <ul className="divide-y border-y leading-snug [&>li]:py-3">
        <li>One tutorial, one review, one mixed practice, one coding example and one system design a day</li>
        <li>Points, streak and badges like everybody else</li>
        <li>Only in this browser. After 7 days without a visit your progress is gone</li>
      </ul>
      <Suspense>
        <Start />
      </Suspense>
      <div className="border-t pt-3">
        <p>
          We need a cookie to recognise you. <TextLink href="/privacy">What we store about you</TextLink>
        </p>
        <p>
          When you start, you accept the <TextLink href="/terms">terms</TextLink>.
        </p>
      </div>
    </Gate>
  );
}

async function Start() {
  await connection();
  const { GUESTS, turnstile } = env();
  if (GUESTS !== "open") redirect("/sign-in");
  return <StartAsGuest siteKey={turnstile?.siteKey} />;
}
