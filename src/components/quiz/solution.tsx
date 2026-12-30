import { CodeBlock } from "@/components/code-block";
import { Breakdown } from "@/components/explanation/breakdown";
import { Helps } from "@/components/explanation/helps";
import { Fold } from "@/components/fold";
import { LinkButton } from "@/components/link-button";
import { ExternalLink, Prose, TextLink } from "@/components/text";
import type { Solution as SolutionData } from "@/services/quiz";

type ModelAnswerProps = { solution: SolutionData; /** The look of an answer that is one paragraph. */ className: string };

/** The answer itself: in four parts if they were written, or as one paragraph. */
export const ModelAnswer = ({ solution: { answer, breakdown, simple }, className }: ModelAnswerProps) =>
  breakdown ? <Breakdown breakdown={breakdown} answer={answer} simple={simple} /> : <Prose className={className}>{answer}</Prose>;

/** Everything worth reading after the answer. */
export function Explanation({ solution: { why, about, example, doc, tutorial, simple, walkthrough, breakdown, practice } }: { solution: SolutionData }) {
  return (
    <div className="flex flex-col gap-4">
      {why && <Prose className="text-lg">{why}</Prose>}
      {/* Right below the reason: whoever did not understand it needs this first. An answer in parts has a "Simplify" of its own. */}
      <Helps texts={simple && !breakdown ? [{ feature: "simplify", text: simple }] : []} walkthrough={walkthrough} />
      {practice && (
        <LinkButton href={`/design/practice/${practice.questionId}`} variant="outline" className="self-start">
          Practise this in phases
        </LinkButton>
      )}
      {about && (
        <Fold title="Background">
          <Prose>{about}</Prose>
        </Fold>
      )}
      {example && <CodeBlock name="Example" code={example} />}
      {(doc || tutorial) && (
        <div className="flex flex-col">
          {doc && <ExternalLink href={doc.url}>Official docs: {doc.title}</ExternalLink>}
          {tutorial && (
            <TextLink href={`/tutorials/${tutorial.id}`}>
              From your tutorial: {tutorial.title}
            </TextLink>
          )}
        </div>
      )}
    </div>
  );
}
