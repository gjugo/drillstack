import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import Image from "next/image";
import Link from "next/link";

import { TextLink } from "@/components/text";
import { site } from "@/config/site";

import firstBlock from "./_landing/art/first-block.webp";
import { Day } from "./_landing/day";
import { Hero } from "./_landing/hero";
import { SampleQuestion } from "./_landing/sample-question";
import { GuestTerms, StartLink } from "./_landing/start-link";

const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });

export const metadata: Metadata = { description: site.description };

const tracks = ["AI", "Java", "Spring", "Quarkus", "React", "Next.js", "Angular", "System design", "Security", "SEO"];

const navLink = "inline-flex min-h-11 items-center font-bold underline-offset-4 outline-offset-4 outline-white hover:underline focus-visible:outline-2";
const heading = "text-[clamp(2.25rem,4.6vw,4.25rem)] leading-[0.95] font-black tracking-[-0.035em] text-balance";
const page = "px-5 md:px-[4.3vw]";

export default function LandingPage() {
  return (
    <div className={`${figtree.variable} font-display selection:bg-gold selection:text-ink [--header:4rem] md:[--header:max(3.5rem,4.15vw)]`}>
      <header data-section="review" className={`${page} flex h-(--header) items-center justify-between bg-band text-white`}>
        <span className="text-2xl font-black tracking-[-0.03em] md:text-4xl">{site.name}</span>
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

        <section id="how-it-works" data-section="review" className={`${page} bg-band py-20 text-white md:py-28`}>
          <h2 className={`${heading} max-w-[15em]`}>You read it once. Drillstack asks until you know it.</h2>
          <div className="mt-12 md:mt-16">
            <SampleQuestion />
          </div>
        </section>

        <section>
          <div className={`${page} grid gap-x-16 gap-y-6 py-20 md:py-28 lg:grid-cols-2 lg:items-end`}>
            <h2 className={heading}>One day, five parts</h2>
            <p className="max-w-[34em] text-lg leading-normal md:text-xl">
              Do one or do all five. A full day earns the badge of that weekday, and full days add up to medals and trophies.
            </p>
          </div>
          <Day />
        </section>

        <section className={`${page} py-20 md:py-28`}>
          <ul className="flex flex-wrap gap-x-[0.5em] text-[clamp(2.25rem,6.25vw,6rem)] leading-[1.02] font-black tracking-[-0.04em]">
            {tracks.map((track) => (
              <li key={track}>{track}</li>
            ))}
          </ul>
          <h2 className="mt-10 text-xl font-bold md:text-2xl">Ten tracks. Pick the ones you work with.</h2>
          <p className="mt-2 max-w-[34em] text-lg leading-normal md:text-xl">
            For junior, mid-level and senior developers, as a quiz or as flashcards. New material is added every morning.
          </p>
        </section>

        <section className="relative bg-gold text-ink [--ring:var(--ink)]">
          <div className={`${page} relative z-10 pt-20 pb-6 md:flex md:min-h-[50vw] md:w-1/2 md:flex-col md:justify-center md:py-20`}>
            <h2 className={`${heading} max-w-[8em]`}>Set the first block today.</h2>
            <GuestTerms className="mt-6 max-w-[30em] text-lg leading-normal md:max-w-[min(30em,34vw)] md:text-xl" />
            <div className="mt-8">
              <StartLink label="Start as a guest" variant="ink" />
            </div>
          </div>
          <Image
            src={firstBlock}
            alt="A hand sets down the first of five wooden blocks."
            sizes="(max-width: 767px) 200vw, 100vw"
            className="aspect-[4/3] w-full object-cover object-right md:absolute md:inset-0 md:aspect-auto md:h-full"
          />
        </section>
      </main>
      <footer className={`${page} flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-8`}>
        <p className="font-bold">{site.tagline}</p>
        <nav className="flex gap-6">
          <TextLink href="/privacy">Privacy</TextLink>
          <TextLink href="/styleguide">Style guide</TextLink>
        </nav>
      </footer>
    </div>
  );
}
