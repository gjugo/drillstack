"use client";

import { startPracticeAction } from "@/app/(app)/actions";
import { Button } from "@/components/ui/button";
import { useFocusTitleAfter } from "@/lib/focus-title";
import { useAction } from "@/lib/use-action";

export function StartPractice({ questionId, children, ...props }: { questionId: string } & React.ComponentProps<typeof Button>) {
  const { run, isPending } = useAction();
  const setIsLeaving = useFocusTitleAfter();
  return (
    <Button
      variant="section"
      size="lg"
      {...props}
      disabled={isPending}
      onClick={() => {
        setIsLeaving(true);
        run(() => startPracticeAction({ questionId }));
      }}
    >
      {children}
    </Button>
  );
}
