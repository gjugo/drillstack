import type { Metadata } from "next";

import { QuizOptions } from "@/components/quiz/options-panel";
import { ThemeToggle } from "@/components/theme-toggle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/session";
import { getSettings } from "@/services/users";

import { QuietSwitch, TimezoneSelect } from "./controls";
import { SignOutButton } from "./sign-out-button";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const { level, mode, timezone, quiet } = await getSettings(user.id);
  const timezones = [...new Set([timezone, ...Intl.supportedValuesOf("timeZone")])].sort();
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <Panel title="Questions" about="For the next review or practice; a set in progress keeps its settings.">
        <QuizOptions level={level} mode={mode} />
      </Panel>
      <Panel title="Time zone" about="Your day, and with it your streak, ends at midnight here.">
        <TimezoneSelect timezone={timezone} timezones={timezones} />
      </Panel>
      <Panel title="Look">
        <ThemeToggle />
        <QuietSwitch quiet={quiet} />
      </Panel>
      <Panel title="Account" about={`Signed in as ${user.email}`}>
        <SignOutButton />
      </Panel>
    </main>
  );
}

function Panel({ title, about, children }: { title: string; about?: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
        {about && <CardDescription>{about}</CardDescription>}
      </CardHeader>
      <CardContent className="flex flex-col items-start gap-3">{children}</CardContent>
    </Card>
  );
}
