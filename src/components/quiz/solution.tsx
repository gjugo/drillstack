import Link from "next/link";

import { CodeBlock } from "@/components/code-block";
import { ExternalLink, Label, Prose } from "@/components/text";
import type { Solution as SolutionData } from "@/services/quiz";

/** Everything worth reading after the answer. */
export function Explanation({ solution: { why, about, example, doc, tutorial } }: { solution: SolutionData }) {
  return (
    <div className="flex flex-col gap-4">
      {why && <Prose>{why}</Prose>}
      {about && (
        <div>
          <Label>Background</Label>
          <Prose className="text-muted-foreground">{about}</Prose>
        </div>
      )}
      {example && <CodeBlock name="Example" code={example} />}
      {(doc || tutorial) && (
        <div className="flex flex-col">
          {doc && <ExternalLink href={doc.url}>Official docs: {doc.title}</ExternalLink>}
          {tutorial && (
            <Link href={`/tutorials/${tutorial.id}`} className="inline-flex min-h-11 items-center text-section underline underline-offset-4">
              From your tutorial: {tutorial.title}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
