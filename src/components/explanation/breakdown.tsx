"use client";

import { useState } from "react";

import { Diagram } from "@/components/diagram/diagram";
import { Fold } from "@/components/fold";
import { Label, Prose } from "@/components/text";
import { Tab, Tabs, TabsList, TabsPanel } from "@/components/ui/tabs";
import { Toggle } from "@/components/ui/toggle";
import { features } from "@/config/features";
import type { Breakdown as BreakdownData } from "@/content/explanation";

import { Flow } from "./flow";
import { titles } from "./helps";

const { label, icon: Icon } = features.simplify;

const parts = { arch: "Architecture", deploy: "Deployment", flow: "Flow", explanation: "Explanation" };
type Part = keyof typeof parts;

type Props = { breakdown: BreakdownData; /** The model answer in one paragraph. */ answer: string; /** The explanation in simple words. */ simple?: string };

/** The model answer of an open design question, one part at a time. */
export function Breakdown({ breakdown, answer, simple }: Props) {
  const [part, setPart] = useState<Part>("arch");
  // Kept here, so that it stays on while the reader looks at another part.
  const [isSimple, setIsSimple] = useState(false);
  return (
    <Tabs value={part} onValueChange={setPart}>
      <TabsList aria-label="Parts of the model answer" className="grid grid-cols-2 sm:flex">
        {Object.entries(parts).map(([id, name]) => (
          <Tab key={id} value={id}>
            {name}
          </Tab>
        ))}
      </TabsList>
      {/* Only the current part is on the page: "Read aloud" would read the others. One panel with a key,
          because of two the old one would stay for a frame below the new one. */}
      <TabsPanel key={part} value={part}>
        {(part === "arch" || part === "deploy") && <Diagram diagram={breakdown[part]} />}
        {part === "flow" && <Flow arch={breakdown.arch} flow={breakdown.flow} />}
        {part === "explanation" && (
          <>
            {simple && (
              <Toggle variant="section" className="self-start" pressed={isSimple} onPressedChange={setIsSimple}>
                <Icon aria-hidden />
                {label}
              </Toggle>
            )}
            {simple && isSimple ? (
              <Section title={titles.simplify} text={simple} />
            ) : (
              breakdown.explanation.map((section, i) => <Section key={i} {...section} />)
            )}
            <Fold title="The answer in one paragraph">
              <Prose>{answer}</Prose>
            </Fold>
          </>
        )}
      </TabsPanel>
    </Tabs>
  );
}

const Section = ({ title, text }: { title: string; text: string }) => (
  <section className="break-words">
    <Label>{title}</Label>
    <Prose>{text}</Prose>
  </section>
);
