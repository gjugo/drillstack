import { Drill } from "./letters";
import { PageTitle, SiteName } from "./page";

/** A public screen with one thing to do, in the look of the start page. */
export function Gate({ title, about, children }: { title: React.ReactNode; about?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="@container flex flex-1 flex-col">
      <div className="grid-of-cells flex flex-1 flex-col">
        <header className="sheet-columns flex h-16 shrink-0 items-center px-margin">
          <SiteName href="/" />
        </header>
        <div data-section="review" className="sheet px-margin pb-cell">
          <Drill />
        </div>
        <main data-section="design" className="flex-1 px-margin pt-6 pb-10 md:grid md:grid-cols-2 md:gap-cell md:pt-10">
          <div className="flex flex-col gap-3 pb-6">
            <PageTitle>{title}</PageTitle>
            {about && <p className="text-lg leading-snug text-pretty">{about}</p>}
          </div>
          <div className="flex max-w-xl flex-col gap-5">{children}</div>
        </main>
      </div>
    </div>
  );
}
