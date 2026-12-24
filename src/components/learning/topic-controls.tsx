"use client";

import { Star } from "lucide-react";
import { useOptimistic } from "react";

import { setTopicStateAction } from "@/app/(app)/actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Toggle } from "@/components/ui/toggle";
import { useAction } from "@/lib/use-action";
import type { TopicState } from "@/services/choices";

type State = TopicState | null;
type Props = { topicId: string; title: string; state: State };

function useTopicState({ topicId, state }: Props) {
  const { run } = useAction({ allowMore: true });
  const [shown, change] = useOptimistic(state);
  const set = (next: State) =>
    run(() => {
      change(next);
      return setTopicStateAction({ topicIds: [topicId], state: next });
    });
  return [shown, set] as const;
}

export function PriorityToggle(props: Props) {
  const [state, set] = useTopicState(props);
  const isOn = state === "priority";
  return (
    <Toggle variant="section" aria-label={`Priority: ${props.title}`} pressed={isOn} onPressedChange={(on) => set(on ? "priority" : null)}>
      <Star aria-hidden className={isOn ? "fill-current" : undefined} /> Priority
    </Toggle>
  );
}

/** Whether a topic comes up as a tutorial, and whether it comes first. */
export function TopicControls({ children, ...props }: Props & { children: React.ReactNode }) {
  const [state, set] = useTopicState(props);
  const isPriority = state === "priority";
  return (
    <div className="flex items-start gap-3 py-2">
      <span className="grid h-11 place-items-center px-1">
        <Checkbox aria-label={props.title} checked={state !== "off"} onCheckedChange={(on) => set(on ? null : "off")} />
      </span>
      <div className="min-w-0 flex-1">{children}</div>
      <Toggle variant="section" aria-label={`Priority: ${props.title}`} pressed={isPriority} onPressedChange={(on) => set(on ? "priority" : null)}>
        <Star aria-hidden className={isPriority ? "fill-current" : undefined} />
      </Toggle>
    </div>
  );
}

/** Switches a whole level on or off. Priorities of topics that stay on are kept. */
export function LevelSwitch({ topics }: { topics: { id: string; state: State }[] }) {
  const { run, isPending } = useAction();
  const off = topics.filter((t) => t.state === "off");
  const target = off.length ? off : topics;
  return (
    <Button
      variant="ghost"
      disabled={isPending}
      onClick={() => run(() => setTopicStateAction({ topicIds: target.map((t) => t.id), state: off.length ? null : "off" }))}
    >
      {off.length ? "Check all" : "Uncheck all"}
    </Button>
  );
}
