import { CodeBlock } from "@/components/code-block";
import { Diagram } from "@/components/diagram/diagram";
import { Sequence } from "@/components/diagram/sequence";
import { TableModel } from "@/components/diagram/table-model";
import { Prose } from "@/components/text";
import type { Screen, Walkthrough } from "@/content/explanation";

import { Stages } from "./stages";

/** One screen of a walkthrough without its title. */
export function ScreenContent({ screen, diagrams }: { screen: Screen; diagrams: Walkthrough["diagrams"] }) {
  const { text, code, diagram, focus, sequence, model, stack, timeline } = screen;
  return (
    <>
      <Prose>{text}</Prose>
      {diagram && diagrams && <Diagram diagram={diagrams[diagram]} focus={focus} />}
      {sequence && <Sequence sequence={sequence} />}
      {model && <TableModel model={model} />}
      {stack && <Stages items={stack} />}
      {timeline && <Stages items={timeline} isTimeline />}
      {code && <CodeBlock code={code} />}
    </>
  );
}
