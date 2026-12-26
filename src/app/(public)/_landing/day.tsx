import Image from "next/image";

import { sections, type SectionId } from "@/config/sections";

import { blocks, imageSizes } from "./blocks";

const parts: Record<SectionId, string> = {
  review: "Questions about what you have read, on the day they are due.",
  tutorial: "Read one topic. From then on, its questions are part of your review.",
  mix: "Questions from all your topics, shuffled, so you have to notice what each one is about.",
  code: "A worked example in small steps, with the setup to run it on your laptop.",
  design: "One system from the requirements to the diagram, and why each part is there.",
};

/** The tower taken apart: each block stands on the floor of its own storey, one step further than the last. */
export function Day() {
  return (
    <ul className="text-white [--block:36vw] [--step:4vw] md:[--block:clamp(12rem,21vw,24rem)] md:[--step:5vw]">
      {sections.map(({ id, title }, i) => (
        <li
          key={id}
          data-section={id}
          className="relative flex min-h-[13rem] flex-col justify-start bg-band px-5 pt-7 pb-[calc(var(--block)*0.75)] md:min-h-[clamp(12rem,18vw,19rem)] md:justify-center md:px-[4.3vw] md:py-10"
        >
          <h3 className="text-[clamp(1.75rem,3.4vw,3.25rem)] leading-none font-black tracking-[-0.035em]">{title}</h3>
          <p className="mt-3 max-w-[26em] text-lg leading-normal font-medium md:max-w-[min(26em,42vw)] md:text-xl">{parts[id]}</p>
          <Image
            src={blocks[id].image}
            alt=""
            sizes={imageSizes(id)}
            className="absolute bottom-3 drop-shadow-[0_6px_6px_rgb(0_0_0/0.35)] md:bottom-5"
            style={{ width: `calc(var(--block) * ${blocks[id].width})`, right: `calc(4.3vw + var(--step) * ${sections.length - 1 - i})` }}
          />
        </li>
      ))}
    </ul>
  );
}
