import { CodeBlock } from "@/components/code-block";
import { Fold } from "@/components/fold";
import { Heading } from "@/components/page";
import type { Quiz } from "@/services/quiz";

import { Explanation, ModelAnswer } from "./solution";

type Props = { items: Extract<Quiz, { status: "finished" }>["misses"] };

/** What went wrong in the set, each with its answer and the reason. */
export const Misses = ({ items }: Props) =>
  items.length > 0 && (
    <section className="flex flex-col gap-3">
      <Heading size="sm">Worth another look</Heading>
      <div className="flex flex-col [&>details+details]:border-t-0">
        {items.map(({ id, prompt, code, solution }) => (
          <Fold key={id} title={prompt}>
            {code && <CodeBlock code={code} />}
            <ModelAnswer solution={solution} className="font-bold" />
            <Explanation solution={solution} />
          </Fold>
        ))}
      </div>
    </section>
  );
