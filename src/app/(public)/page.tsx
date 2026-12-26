import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import Image from "next/image";
import Link from "next/link";

import { TextLink } from "@/components/text";
import { site } from "@/config/site";

import firstCell from "./_landing/art/first-cell.webp";
import fiveSheets from "./_landing/art/five-sheets.webp";
import { Day } from "./_landing/day";
import { Hero } from "./_landing/hero";
import { SampleQuestion } from "./_landing/sample-question";
import { GuestTerms, StartLink } from "./_landing/start-link";

const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });

export const metadata: Metadata = { description: site.description };

const tracks = ["AI", "Java", "Spring", "Quarkus", "React", "Next.js", "Angular", "System design", "Security", "SEO"];

const navLink = "inline-flex min-h-11 items-center font-bold underline-offset-4 outline-offset-4 outline-foreground hover:underline focus-visible:outline-2";
const heading = "text-[clamp(2.25rem,4.6vw,4.25rem)] leading-[0.98] font-extrabold tracking-[-0.04em] text-balance";
const body = "text-lg leading-normal md:text-xl";
/** The space above and below a section, in whole cells. */
const space = "py-[calc(var(--cell)*3)] md:py-[calc(var(--cell)*2)]";

const onBand = "sheet-columns bg-band text-white [--line:var(--line-band)]";

export default function LandingPage() {
  return (
    <div className={`${figtree.variable} @container font-display selection:bg-gold selection:text-ink`}>
      <div className="grid-of-cells">
        <header data-section="review" className="sheet-columns flex h-[calc(var(--cell)*2)] items-center justify-between px-(--margin)">
          <span className="text-2xl font-extrabold tracking-[-0.03em] md:text-[length:calc(var(--cell)*0.75)]">{site.name}</span>
          <nav className="flex gap-6 md:gap-10 md:text-xl">
            <a href="#how-it-works" className={navLink}>
              How it works
            </a>
            <Link href="/sign-in" className={navLink}>
              Sign in
            </Link>
          </nav>
        </header>
        <main>
          <Hero />

          <section
            id="how-it-works"
            data-section="review"
            className={`${onBand} px-(--margin) ${space}`}
          >
            <h2 className={`${heading} max-w-[15em]`}>You read it once. Drillstack asks until you know it.</h2>
            <div className="light mt-12 md:mt-(--cell)">
              <SampleQuestion />
            </div>
          </section>

          <section>
            <div className="sheet-columns md:flex md:items-end">
              <Image
                src={fiveSheets}
                alt="Five sheets of printed paper, one in each section colour, lie stacked like stairs."
                sizes="(max-width: 767px) 100vw, 55vw"
                className="aspect-[3/2] w-full object-cover md:w-[calc(var(--margin)+var(--cell)*12)]"
              />
              <div className="px-(--margin) pt-(--cell) md:w-[calc(var(--margin)+var(--cell)*10)] md:pb-(--cell) md:pl-(--cell)">
                <h2 className={heading}>One day, five parts</h2>
                <p className={`mt-5 max-w-[34em] ${body}`}>
                  Do one or do all five. A full day earns the badge of that weekday, and full days add up to medals and trophies.
                </p>
              </div>
            </div>
            <div className={`sheet px-(--margin) ${space}`}>
              <Day />
            </div>
          </section>

          <section className="sheet-columns px-(--margin) pb-[calc(var(--cell)*3)] md:pb-[calc(var(--cell)*2)]">
            <h2 className={`${heading} max-w-[12em]`}>Ten tracks. Pick the ones you work with.</h2>
            <p className={`mt-5 max-w-[34em] ${body}`}>
              For junior, mid-level and senior developers, as a quiz or as flashcards. New material is added every morning.
            </p>
            <ul className="mt-(--cell) grid border-b-2 border-foreground text-[length:calc(var(--cell)*1.5)] font-extrabold tracking-[-0.04em] md:grid-flow-col md:grid-cols-2 md:grid-rows-5 md:text-[length:calc(var(--cell)*1.35)]">
              {tracks.map((track) => (
                <li key={track} className="flex h-[calc(var(--cell)*2)] items-center border-t-2 border-foreground leading-none">
                  {track}
                </li>
              ))}
            </ul>
          </section>

          <section data-section="design" className={`${onBand} md:flex`}>
            <div className="flex flex-col justify-center px-(--margin) py-[calc(var(--cell)*3)] md:w-[calc(var(--margin)+var(--cell)*9)] md:pr-(--cell)">
              <h2 className={`${heading} max-w-[8em]`}>Set the first block today.</h2>
              <GuestTerms className={`mt-6 max-w-[30em] ${body}`} />
              <div className="mt-8">
                <StartLink label="Start as a guest" variant="paper" />
              </div>
            </div>
            <Image
              src={firstCell}
              alt="A hand puts a square of coloured paper into a cell of a printed grid."
              sizes="(max-width: 767px) 100vw, 60vw"
              className="aspect-[3/2] w-full object-cover object-left md:min-h-[calc(var(--cell)*10)] md:w-0 md:grow"
            />
          </section>
        </main>
        <footer className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 px-(--margin) py-8">
          <p className="font-bold">{site.tagline}</p>
          <nav className="flex gap-6">
            <TextLink href="/privacy">Privacy</TextLink>
            <TextLink href="/styleguide">Style guide</TextLink>
          </nav>
        </footer>
      </div>
    </div>
  );
}
