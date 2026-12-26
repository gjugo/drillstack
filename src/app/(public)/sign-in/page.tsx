import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { Gate } from "@/components/gate";
import { TextLink } from "@/components/text";
import { env } from "@/config/env";
import { site } from "@/config/site";
import { findUser } from "@/lib/session";

import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <Gate title={`Sign in to ${site.name}`} about="There is no password.">
      <Suspense>
        <Form />
      </Suspense>
      <Suspense>
        <Registration />
      </Suspense>
    </Gate>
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
  const isOpen = REGISTRATION === "open";
  return (
    <div className="flex flex-col items-start border-t pt-3">
      <p>{isOpen ? "New here? The same link creates your account." : "New accounts need an invitation for now. If you have one, the same link creates your account."}</p>
      {user?.isAnonymous && <p>Open the link in this browser, {user.name}, or your progress as a guest stays behind.</p>}
      {!user && GUESTS === "open" && <TextLink href="/try">Try it without an account</TextLink>}
      <p>
        When you create an account, you accept the <TextLink href="/terms">terms</TextLink>.
      </p>
      <TextLink href="/privacy">Privacy</TextLink>
    </div>
  );
}
