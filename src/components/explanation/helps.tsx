"use client";

import { ChevronUp } from "lucide-react";
import { useId, useState } from "react";

import { CodeBlock } from "@/components/code-block";
import { Label, Prose } from "@/components/text";
import { Button } from "@/components/ui/button";
import { features } from "@/config/features";
import type { Walkthrough as WalkthroughData } from "@/content/explanation";

import { Walkthrough } from "./walkthrough";

export const titles = { simplify: "In simple words", explainSimply: "In simple words", moreDetails: "In more detail" };

type Text = { feature: keyof typeof titles; text: string; code?: string };

/** Buttons for what was written in advance about an item. What does not exist has no button. */
export function Helps({ texts = [], walkthrough }: { texts?: Text[]; walkthrough?: WalkthroughData }) {
  const id = useId();
  const [open, setOpen] = useState<Text["feature"]>();
  if (!texts.length && !walkthrough) return null;

  const shown = texts.find(({ feature }) => feature === open);

  /** The button can be a screen further up by now. */
  function close() {
    document.getElementById(`${id}${open}-button`)?.focus();
    setOpen(undefined);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2" data-no-read>
        {texts.map(({ feature }) => {
          const { label, icon: Icon } = features[feature];
          return (
            <Button
              key={feature}
              id={`${id}${feature}-button`}
              variant="outline"
              aria-expanded={open === feature}
              aria-controls={id}
              onClick={() => setOpen(open === feature ? undefined : feature)}
            >
              <Icon aria-hidden />
              {label}
            </Button>
          );
        })}
        {walkthrough && <Walkthrough walkthrough={walkthrough} />}
      </div>
      {/* Not only hidden while closed: "Read aloud" would read it. */}
      <section id={id} hidden={!shown}>
        {shown && (
          <div key={shown.feature} className="flex animate-appear flex-col gap-3 border-t-2 border-foreground pt-3">
            <Label>{titles[shown.feature]}</Label>
            <Prose>{shown.text}</Prose>
            {shown.code && <CodeBlock code={shown.code} />}
            <Button variant="ghost" className="self-start" onClick={close} data-no-read>
              <ChevronUp aria-hidden />
              Close
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
