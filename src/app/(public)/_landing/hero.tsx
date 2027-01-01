import { sections } from "@/config/sections";
import { site } from "@/config/site";

import { Drill } from "@/components/letters";
import { StartLink } from "./start-link";

/** The first screen: with the header 15.5 cells high, and `--cell` is small enough for that to fit in the window. */
export function Hero() {
  return (
    <section data-section="review">
      <div className="sheet px-(--margin)">
        <Drill />
      </div>
      <div className="sheet-columns grid gap-y-5 px-(--margin) py-(--cell) md:grid-cols-2 lg:min-h-[calc(var(--cell)*4)] lg:grid-cols-[9fr_7fr_6fr] lg:items-center lg:py-0">
        <h1 className="text-[clamp(2.25rem,11.5vw,3.5rem)] leading-[0.98] font-extrabold tracking-[-0.04em] text-balance md:text-[length:calc(var(--cell)*1.1)] md:text-nowrap">
          Five blocks a day <br className="max-md:hidden" />
          keep you sharp.
        </h1>
        <p className="text-lg leading-snug font-medium text-pretty md:text-[length:max(1.0625rem,calc(var(--cell)*0.35))] lg:pr-(--cell)">
          {site.description}
        </p>
        <div data-section="design">
          <StartLink label="Try it without an account" variant="section" />
        </div>
      </div>
      <ul className="sheet grid gap-1 px-(--margin) pb-(--cell) text-white md:grid-cols-5 md:pb-[calc(var(--cell)*0.5)]">
        {sections.map(({ id, title }, i) => (
          <li
            key={id}
            data-section={id}
            className="flex h-[calc(var(--cell)*1.5)] animate-uncover items-center bg-band px-4 text-xl font-extrabold tracking-[-0.02em] md:h-[calc(var(--cell)*2)] md:px-[calc(var(--cell)*0.35)] md:text-[length:calc(var(--cell)*0.42)]"
            style={{ animationDelay: `${300 + i * 60}ms` }} // the cells of DRILL have started by then
          >
            {title}
          </li>
        ))}
      </ul>
    </section>
  );
}
