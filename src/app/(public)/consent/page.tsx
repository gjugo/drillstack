import type { Metadata } from "next";
import { Suspense } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { site } from "@/config/site";
import { requireUser } from "@/lib/session";
import { readConsentRequest } from "@/services/auth";

import { ConsentButtons } from "./consent-buttons";

export const metadata: Metadata = { title: "Allow access" };

export default function ConsentPage({ searchParams }: PageProps<"/consent">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center p-4">
      <Suspense>
        <Consent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Consent({ searchParams }: Pick<PageProps<"/consent">, "searchParams">) {
  const user = await requireUser();
  const query = new URLSearchParams(
    Object.entries(await searchParams).flatMap(([name, value]) => [value ?? []].flat().map((v) => [name, v])),
  );
  const request = user.role === "admin" ? await readConsentRequest(query) : null;
  if (!request)
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {user.role === "admin"
            ? "This request has expired or was changed. Start again in the program that sent you here."
            : "Only an admin can allow this."}
        </AlertDescription>
      </Alert>
    );
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1>
            Allow {request.clientName} to use {site.name}?
          </h1>
        </CardTitle>
        <CardDescription>
          It can read, add, replace and hide tutorials, questions, coding examples and system designs. It can’t see
          your progress.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">Program from</dt>
          <dd className="break-all">{request.clientHost}</dd>
          <dt className="text-muted-foreground">Sends you back to</dt>
          <dd className="break-all">{request.returnHost}</dd>
          <dt className="text-muted-foreground">Signed in as</dt>
          <dd className="break-all">{user.email}</dd>
        </dl>
        <ConsentButtons query={request.query} />
      </CardContent>
    </Card>
  );
}
