import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Page, PageTitle } from "@/components/page";
import { site } from "@/config/site";
import { requireUser } from "@/lib/session";
import { getTracks } from "@/services/choices";
import { hasSettings } from "@/services/users";

import { WelcomeForm } from "./welcome-form";

export const metadata: Metadata = { title: "Welcome" };

/** The first steps. Home sends everyone here who has no settings yet. */
export default async function WelcomePage() {
  const user = await requireUser();
  if (await hasSettings(user.id)) redirect("/home");
  return (
    <Page section="tutorial">
      <PageTitle>Welcome to {site.name}</PageTitle>
      <p className="text-muted-foreground">
        Two questions, then your first tutorial. You can change both answers at any time.
      </p>
      <WelcomeForm tracks={await getTracks("quiz")} />
    </Page>
  );
}
