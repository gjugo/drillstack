import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { TextLink } from "@/components/text";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { env } from "@/config/env";
import { site } from "@/config/site";
import { findUser } from "@/lib/session";

import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center p-4">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1>Sign in to {site.name}</h1>
          </CardTitle>
          <CardDescription>
            There is no password.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Suspense>
            <Form />
          </Suspense>
          <Suspense>
            <Registration />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}

async function Form() {
  await connection();
  const { google, mail, turnstile } = env();
  return <SignInForm hasGoogle={Boolean(google)} isPrinted={!mail} siteKey={turnstile?.siteKey} />;
}

/** Read for each request: the setting may change without a new build. */
async function Registration() {
  const user = await findUser();
  const { REGISTRATION, GUESTS } = env();
  return (
    <div className="text-sm text-muted-foreground">
      <p>{REGISTRATION === "open" ? "New here? The same link creates your account." : "New accounts are closed for now."}</p>
      {user?.isAnonymous ? (
        <p>{REGISTRATION === "open" && `Open the link in this browser, ${user.name}, or your progress as a guest stays behind.`}</p>
      ) : (
        GUESTS === "open" && <TextLink href="/try">Try it without an account</TextLink>
      )}
      <TextLink href="/privacy" className="ml-auto block">
        Privacy
      </TextLink>
    </div>
  );
}
