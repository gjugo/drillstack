import { connection } from "next/server";
import { Suspense } from "react";

import { Heading, PageTitle, SiteName } from "@/components/page";
import { env } from "@/config/env";

/** The frame of the privacy page and the terms. */
export const LegalPage = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 p-4 pt-3 leading-relaxed sm:p-8">
    <header>
      <SiteName href="/" />
      <PageTitle>{title}</PageTitle>
    </header>
    {children}
  </main>
);

export const Part = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="flex flex-col gap-2 border-t-2 border-foreground pt-4">
    <Heading>{title}</Heading>
    {children}
  </section>
);

/** Who runs the app. Read for each request: the setting may change without a new build. */
export const Contact = () => (
  <Suspense>
    <ContactText />
  </Suspense>
);

async function ContactText() {
  await connection();
  return <p>{env().PRIVACY_CONTACT ?? "Whoever runs this copy of the app has not named a contact yet."}</p>;
}
