import type { SectionId } from "@/config/sections";

/** Gives everything inside the colour of the section. */
export function SectionPage({ section, children }: { section: SectionId; children: React.ReactNode }) {
  return (
    <main data-section={section} className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6">
      {children}
    </main>
  );
}
