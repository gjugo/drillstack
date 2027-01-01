"use client";

import { useRef } from "react";

import type { SectionId } from "@/config/sections";
import { play } from "@/lib/motion";
import { useChange } from "@/lib/use-change";

/** How long a letter rises, in milliseconds. */
export const riseTime = 600;

const clip = (share: number) => `inset(${(1 - share) * 100}% 0 0)`;

/** One letter in colour up to its share. It rises when there is more than last time, and never on a mere visit. */
export function LetterFill({ id, share, ...props }: { id: SectionId; share: number } & React.ComponentProps<"path">) {
  const path = useRef<SVGPathElement>(null);
  useChange(`letter-${id}`, share, (before) => {
    if (before < share) play(path.current, [{ clipPath: clip(before) }, { clipPath: clip(share) }], { duration: riseTime });
  });
  return <path ref={path} style={{ clipPath: clip(share) }} {...props} />;
}
