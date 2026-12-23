import type { Metadata } from "next";
import { Suspense } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/session";
import { getOverview } from "@/services/progress";

import { SignOutButton } from "./sign-out-button";

export const metadata: Metadata = { title: "Home" };

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-8">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Overview />
      </Suspense>
    </main>
  );
}

/** Proves login and import. The real home page comes with phase 2. */
async function Overview() {
  const user = await requireUser();
  const { points, days, streak } = await getOverview(user.id);
  const figures = [
    { label: "Points", value: points },
    { label: "Day streak", value: streak.current },
    { label: "Best streak", value: streak.best },
    { label: "Days practised", value: days },
  ];
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Your progress</h1>
          <p className="text-sm text-muted-foreground">Signed in as {user.email}</p>
        </div>
        <SignOutButton />
      </header>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {figures.map(({ label, value }) => (
          <Card key={label}>
            <CardHeader>
              <CardTitle>{label}</CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-semibold tabular-nums">{value}</CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
