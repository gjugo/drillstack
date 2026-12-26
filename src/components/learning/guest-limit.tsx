import { GuestNote } from "@/components/guest-note";
import { LinkButton } from "@/components/link-button";
import { BandTitle, SectionPage } from "@/components/page";
import type { SectionId } from "@/config/sections";

/** Instead of an item that is not the guest's one for today. */
export const GuestLimit = ({ section, href }: { section: SectionId; href: string }) => (
  <SectionPage section={section} band={<BandTitle>Not for today</BandTitle>}>
    <GuestNote>Guests open one of these a day, and what they have finished before. With an account you can open all of them.</GuestNote>
    <LinkButton href={href} variant="section" size="lg" className="self-start">
      Show today’s
    </LinkButton>
  </SectionPage>
);
