import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { env } from "@/config/env";
import { site } from "@/config/site";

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
  const { GOOGLE_CLIENT_ID, RESEND_API_KEY } = env();
  return <SignInForm hasGoogle={Boolean(GOOGLE_CLIENT_ID)} isPrinted={!RESEND_API_KEY} />;
}

/** Read for each request: the setting may change without a new build. */
async function Registration() {
  await connection();
  return (
    <p className="text-sm text-muted-foreground">
      {env().REGISTRATION === "open" ? "New here? The same link creates your account." : "New accounts are closed for now."}
    </p>
  );
}
