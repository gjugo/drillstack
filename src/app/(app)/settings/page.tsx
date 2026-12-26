import type { Metadata } from "next";

import { GuestNote } from "@/components/guest-note";
import { LinkButton } from "@/components/link-button";
import { Page, PageTitle } from "@/components/page";
import { QuizOptions } from "@/components/quiz/options-panel";
import { TextLink } from "@/components/text";
import { buttonVariants } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { deletionPhrase } from "@/services/account";
import { getNickname } from "@/services/leaderboard";
import { getSettings } from "@/services/users";

import { DeleteAccount } from "./account-controls";
import { QuietSwitch, TimezoneSelect } from "./controls";
import { LeaderboardControls } from "./leaderboard-controls";
import { SignOutButton } from "./sign-out-button";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const [{ level, mode, timezone, quiet }, nickname] = await Promise.all([getSettings(user.id), getNickname(user.id)]);
  const timezones = [...new Set([timezone, ...Intl.supportedValuesOf("timeZone")])].sort();
  return (
    <Page>
      <PageTitle>Settings</PageTitle>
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
      <Panel
        id="leaderboard"
        title="Leaderboard"
        about="Off until you join. Other users then see your nickname and your points from first answers, also earlier ones, and nothing else."
      >
        {user.isAnonymous ? <p>You can join once you have an account.</p> : <LeaderboardControls nickname={nickname} />}
        <LinkButton href="/leaderboard" variant="outline">
          Show the leaderboard
        </LinkButton>
      </Panel>
      {user.role === "admin" && (
        <Panel title="Admin" about="Drafts, reported questions, what the daily refill saved, and who uses the app.">
          <LinkButton href="/admin" variant="outline">
            New content
          </LinkButton>
          <LinkButton href="/admin/users" variant="outline">
            Users
          </LinkButton>
        </Panel>
      )}
      {user.isAnonymous ? (
        <GuestNote>
          You are a guest, and your name here is <strong>{user.name}</strong>. It stays as it is until you have an account.
        </GuestNote>
      ) : (
        <Panel title="Account" about={`Signed in as ${user.email}`}>
          <SignOutButton />
        </Panel>
      )}
      <Panel
        title="Your data"
        about={`Everything the app stores about you, as a JSON file. Deleting your account removes it for good.${
          // The same people as in the hook in services/auth.ts.
          user.isAnonymous || user.role === "admin" ? "" : " Only the e-mail that told the admin about your registration stays, until you ask us to delete it."
        }`}
      >
        {/* Not a LinkButton: Next.js would load the file ahead of the click. The server names the file; `download` would hide a refusal. */}
        <a href="/api/export" className={cn(buttonVariants({ variant: "outline" }))}>
          Download my data
        </a>
        <DeleteAccount confirmation={deletionPhrase(user)} />
        <div className="flex gap-6">
          <TextLink href="/privacy">Privacy</TextLink>
          <TextLink href="/terms">Terms</TextLink>
        </div>
      </Panel>
    </Page>
  );
}

function Panel({ id, title, about, children }: { id?: string; title: string; about?: string; children: React.ReactNode }) {
  return (
    <Card id={id} className="scroll-mt-4 md:grid md:grid-cols-[2fr_3fr] md:gap-8">
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
        {about && <CardDescription>{about}</CardDescription>}
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col items-start gap-3">{children}</CardContent>
    </Card>
  );
}
