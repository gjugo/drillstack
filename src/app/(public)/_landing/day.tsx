import { sections, type SectionId } from "@/config/sections";
import { cn } from "@/lib/utils";

import { Letter } from "@/components/letters";

/** `letter` and `indent`: the columns where the letter and its text begin, so that DRILL runs diagonally across the sheet. */
const parts: Record<SectionId, { text: string; letter: string; indent: string }> = {
  review: {
    text: "Questions about what you have read, on the day they are due.",
    letter: "md:left-0",
    indent: "md:pl-[calc(var(--cell)*4)]",
  },
  tutorial: {
    text: "Read one topic. From then on, its questions are part of your review.",
    letter: "md:left-[calc(var(--cell)*5)]",
    indent: "md:pl-[calc(var(--cell)*9)]",
  },
  mix: {
    text: "Questions from all your topics, shuffled, so you have to notice what each one is about.",
    letter: "md:left-[calc(var(--cell)*10)]",
    indent: "md:pl-[calc(var(--cell)*12)]",
  },
  code: {
    text: "A worked example in small steps, with the setup to run it on your laptop.",
    letter: "md:left-[calc(var(--cell)*14)]",
    indent: "md:pl-[calc(var(--cell)*4)]",
  },
  design: {
    text: "One system from the requirements to the diagram, and why each part is there.",
    letter: "md:left-[calc(var(--cell)*18)]",
    indent: "md:pl-[calc(var(--cell)*8)]",
  },
};

/** The word of the first screen taken apart: five letters, one for each part of the day. They fill as they come into view. */
export function Day() {
  return (
    <ul className="flex flex-col gap-(--cell)">
      {sections.map(({ id, title }) => (
        <li
          key={id}
          data-section={id}
          className={cn("relative flex min-h-[calc(var(--cell)*4)] flex-col justify-center pl-[calc(var(--cell)*3.5)]", parts[id].indent)}
        >
          <Letter id={id} rises className={cn("absolute top-0 left-0", parts[id].letter)} />
          <h3 className="text-2xl leading-none font-extrabold tracking-[-0.035em] md:text-[length:max(1.75rem,calc(var(--cell)*0.8))]">{title}</h3>
          <p className="mt-3 text-lg leading-snug font-medium text-pretty md:max-w-[min(26em,calc(var(--cell)*9))] md:text-xl">{parts[id].text}</p>
        </li>
      ))}
    </ul>
  );
}
