import type { StaticImageData } from "next/image";

import type { SectionId } from "@/config/sections";

import code from "./art/block-code.webp";
import design from "./art/block-design.webp";
import mix from "./art/block-mix.webp";
import review from "./art/block-review.webp";
import tutorial from "./art/block-tutorial.webp";

type Block = {
  image: StaticImageData;
  /** Sizes in widths of the tower. The band is as high as the front of its block, so the joints lie on its edges. */
  height: number;
  width: number;
  left: number;
  top: number;
};

export const blocks: Record<SectionId, Block> = {
  review: { image: review, height: 0.2488, width: 0.5444, left: 0.2093, top: -0.1632 },
  tutorial: { image: tutorial, height: 0.2491, width: 0.8812, left: 0.0555, top: -0.0875 },
  mix: { image: mix, height: 0.2548, width: 0.8734, left: 0.0566, top: -0.1009 },
  code: { image: code, height: 0.2636, width: 0.9060, left: 0.0478, top: -0.1205 },
  design: { image: design, height: 0.4415, width: 1.0594, left: -0.0287, top: -0.1249 },
};

/** The same everywhere on the page, so that the browser loads each block once. */
export const imageSizes = (id: SectionId) => {
  const share = blocks[id].width;
  return `(max-width: 767px) ${Math.ceil(share * 46)}vw, (max-width: 1100px) ${Math.ceil(share * 38)}vw, ${Math.ceil(share * 26.7)}vw`;
};
