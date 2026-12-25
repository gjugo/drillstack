import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { TextLink } from "@/components/text";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { env } from "@/config/env";
import { site } from "@/config/site";

import { StartAsGuest } from "./start-as-guest";

export const metadata: Metadata = { title: "Try it" };

export default function TryPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center p-4">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1>Try {site.name} without an account</h1>
          </CardTitle>
          <CardDescription>You get a name from us and start right away.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <ul className="list-disc pl-5">
            <li>One tutorial, one review, one mixed practice, one coding example and one system design a day</li>
            <li>Points, streak and badges like everybody else</li>
            <li>Only in this browser. After 7 days without a visit your progress is gone</li>
          </ul>
          <Suspense>
            <Start />
          </Suspense>
          <p className="text-sm text-muted-foreground">
            We need a cookie to recognise you. <TextLink href="/privacy">What we store about you</TextLink>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}

async function Start() {
  await connection();
  const { GUESTS, turnstile } = env();
  if (GUESTS !== "open") redirect("/sign-in");
  return <StartAsGuest siteKey={turnstile?.siteKey} />;
}
