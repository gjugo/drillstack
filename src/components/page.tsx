import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import type { SectionId } from "@/config/sections";
import { site } from "@/config/site";
import { cn } from "@/lib/utils";

import { Letter } from "./letters";

/** A screen on plain paper. */
export function Page({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <main className="flex-1 px-margin pt-5 pb-10 md:pt-8">
      <div className={cn("flex max-w-4xl flex-col gap-8", className)} {...props} />
    </main>
  );
}

export const PageTitle = ({ className, ...props }: React.ComponentProps<"h1">) => (
  <h1 className={cn("text-4xl leading-none font-extrabold tracking-[-0.04em] text-balance md:text-5xl", className)} {...props} />
);

/** The title of a part of a page; `sm` for a smaller part. */
export const Heading = ({ size = "lg", className, ...props }: React.ComponentProps<"h2"> & { size?: "sm" | "lg" }) => (
  <h2 className={cn("leading-tight font-extrabold", size === "lg" ? "text-2xl tracking-[-0.03em]" : "text-xl tracking-[-0.02em]", className)} {...props} />
);

/** The name of the app, as the way to its first page. */
export const SiteName = ({ className, ...props }: React.ComponentProps<typeof Link>) => (
  <Link className={cn("inline-flex min-h-11 items-center text-2xl font-extrabold tracking-[-0.03em]", className)} {...props}>
    {site.name}
  </Link>
);

type SectionPageProps = React.ComponentProps<"main"> & {
  section: SectionId;
  /** Where the way back leads. */
  back?: { href: string; label: string };
  /** Instead of the way back. */
  top?: React.ReactNode;
  /** At the top right of the band, such as the number of the question. */
  corner?: React.ReactNode;
  /** What stands on the band. */
  band: React.ReactNode;
  /** Shows the letter of the section on a phone too, where the band has room for it. */
  hasLetter?: boolean;
};

/** A screen of one part of the day: a band in its colour, above the content on a phone and beside it on a laptop. */
export function SectionPage({ section, back = { href: "/home", label: "Today" }, top, corner, band, hasLetter, children, ...props }: SectionPageProps) {
  return (
    <main data-section={section} className="flex flex-1 flex-col lg:grid lg:grid-cols-[calc(var(--margin)+var(--cell)*8)_minmax(0,1fr)]" {...props}>
      <div className="on-band">
        <div className="sheet-columns flex flex-col gap-3 px-margin pt-1 pb-5 lg:sticky lg:top-0 lg:min-h-[calc(100svh-4rem)] lg:gap-6 lg:pt-4 lg:pr-cell lg:pb-cell">
          {top ?? (
            <div className="flex min-h-11 items-center justify-between gap-4 font-bold" data-no-read>
              <Link href={back.href} className="inline-flex min-h-11 items-center gap-2 underline-offset-4 hover:underline active:underline">
                <ArrowLeft aria-hidden className="size-5" />
                {back.label}
              </Link>
              {corner}
            </div>
          )}
          {band}
          <Letter
            id={section}
            className={cn("mt-auto fill-white [--background:var(--band)] max-lg:[--unit:calc(var(--cell)*0.75)]", !hasLetter && "max-lg:hidden")}
          />
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col px-margin pt-6 lg:pt-8 lg:pl-cell">
        <div className="flex w-full max-w-3xl flex-1 flex-col gap-6">{children}</div>
      </div>
    </main>
  );
}

/** The title on a band. */
export const BandTitle = ({ className, ...props }: React.ComponentProps<"h1">) => (
  <h1 className={cn("text-3xl leading-[1.02] font-extrabold tracking-[-0.035em] text-balance break-words lg:text-5xl", className)} {...props} />
);

/** The main action stays at the bottom edge of the screen, however long the page is. Last in a page. */
export const ActionBar = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div
    className={cn("sticky bottom-0 z-10 order-last -mx-margin mt-auto flex items-center gap-3 border-t-2 border-foreground bg-background px-margin py-3 lg:mx-0 lg:px-0", className)}
    data-no-read
    {...props}
  />
);
