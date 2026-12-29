import { AskQuestion } from "@/components/ask-question";
import { CodeBlock } from "@/components/code-block";
import { Fold } from "@/components/fold";
import { Heading } from "@/components/page";
import { questionMaterial } from "@/domain/ask-prompt";
import type { Quiz } from "@/services/quiz";

import { Explanation, ModelAnswer } from "./solution";

type Props = { items: Extract<Quiz, { status: "finished" }>["misses"] };

/** What went wrong in the set, each with its answer and the reason. */
export const Misses = ({ items }: Props) =>
  items.length > 0 && (
    <section className="flex flex-col gap-3">
      <Heading size="sm">Worth another look</Heading>
      <div className="flex flex-col [&>details+details]:border-t-0">
        {items.map((item) => (
          <Fold key={item.id} title={item.prompt}>
            {item.code && <CodeBlock code={item.code} />}
            <ModelAnswer solution={item.solution} className="font-bold" />
            <Explanation solution={item.solution} />
            <AskQuestion material={questionMaterial(item)} />
          </Fold>
        ))}
      </div>
    </section>
  );
