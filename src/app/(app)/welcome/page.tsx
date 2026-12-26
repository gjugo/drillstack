import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { BandTitle, SectionPage } from "@/components/page";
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
    <SectionPage
      section="tutorial"
      top={<></>}
      band={
        <div className="flex flex-col gap-3 pt-4">
          <BandTitle className="text-4xl">Welcome to {site.name}</BandTitle>
          <p className="text-lg leading-snug">Two questions, then your first tutorial. You can change both answers at any time.</p>
        </div>
      }
    >
      <WelcomeForm tracks={await getTracks("quiz")} />
    </SectionPage>
  );
}
