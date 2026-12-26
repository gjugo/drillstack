import Image from "next/image";

import { sections, type SectionId } from "@/config/sections";
import { site } from "@/config/site";
import { cn } from "@/lib/utils";

import { blocks, imageSizes } from "./blocks";
import { StartLink } from "./start-link";

const inTowers = (n: number) => `calc(var(--tower) * ${n})`;

/**
 * The five parts of a day as five storeys, and a tower that crosses them. `--tower` is its width:
 * as large as the window allows below the button, so that the whole tower is in the first screen.
 */
export function Hero() {
  return (
    <section
      data-section="review"
      className="flex flex-col overflow-clip bg-band text-white md:min-h-[calc(100svh-var(--header))] [--ring:white] [--tower:46vw] md:[--tower:clamp(13rem,min(38vw,(100svh-min(20vw+7.5rem,29rem))/1.48),32rem)]"
    >
      <div className="px-5 pt-8 md:px-[4.3vw] md:pt-[2.35vw]">
        <h1 className="max-w-[9em] text-[clamp(2.75rem,6.25vw,6rem)] leading-[0.86] font-black tracking-[-0.04em]">
          Five blocks a day keep you sharp.
        </h1>
        <p className="mt-5 max-w-[25.5em] text-[clamp(1.0625rem,1.5vw,1.5rem)] leading-[1.3] font-medium md:mt-[1.3vw]">{site.description}</p>
        <div className="mt-6 md:mt-[1.25vw]">
          <StartLink label="Try it without an account" variant="gold" />
        </div>
      </div>
      <ul className="mt-12 flex grow flex-col md:mt-[0.3vw]">
        {sections.map(({ id, title }, i) => (
          <Storey key={id} id={id} title={title} floor={sections.length - 1 - i} />
        ))}
      </ul>
    </section>
  );
}

function Storey({ id, title, floor }: { id: SectionId; title: string; floor: number }) {
  const { image, height, width, left, top } = blocks[id];
  return (
    <li
      data-section={id}
      className={cn("relative flex items-center bg-band px-5 md:px-[4.3vw]", floor === 0 && "grow pb-[calc(var(--tower)*0.09)]")}
      style={{ minHeight: inTowers(height) }}
    >
      <span className="text-[clamp(1.25rem,6vw,2rem)] font-black tracking-[-0.03em] md:text-[length:calc(var(--tower)*0.124)]">{title}</span>
      <div
        className="absolute left-[52%] md:left-[calc(73.6%-var(--tower)/2)]"
        style={{ top: inTowers(top), width: inTowers(width), marginLeft: inTowers(left), zIndex: floor + 1 }}
      >
        {floor === 0 && <div className="absolute inset-x-[12%] bottom-[2%] h-[20%] rounded-[50%] bg-black/40 blur-md" />}
        <Image
          src={image}
          alt=""
          loading="eager"
          sizes={imageSizes(id)}
          className="relative w-full animate-settle drop-shadow-[0_4px_3px_rgb(0_0_0/0.5)]"
          style={{ "--gap": inTowers(floor * 0.07), animationDelay: `${floor * 70}ms` } as React.CSSProperties}
        />
      </div>
    </li>
  );
}
