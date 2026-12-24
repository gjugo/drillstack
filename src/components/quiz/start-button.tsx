"use client";

import { extendQuizAction, startQuizAction } from "@/app/(app)/actions";
import { Button } from "@/components/ui/button";
import { useAction } from "@/lib/use-action";
import type { QuizKind } from "@/services/quiz";

export function StartButton({ kind, more, children, ...props }: { kind: QuizKind; more?: boolean } & React.ComponentProps<typeof Button>) {
  const { run, isPending } = useAction();
  return (
    <Button variant="section" size="lg" {...props} disabled={props.disabled || isPending} onClick={() => run(() => (more ? extendQuizAction : startQuizAction)({ kind }))}>
      {children}
    </Button>
  );
}
