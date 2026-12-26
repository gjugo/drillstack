"use client";

import { Star } from "lucide-react";
import { setTopicStateAction } from "@/app/(app)/actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Toggle } from "@/components/ui/toggle";
import { useAction, useOptimisticAction } from "@/lib/use-action";
import type { TopicState } from "@/services/choices";

type State = TopicState | null;
type Props = { topicId: string; title: string; state: State };

const useTopicState = ({ topicId, state }: Props) =>
  useOptimisticAction(state, (next: State) => setTopicStateAction({ topicIds: [topicId], state: next }));

type StarProps = { title: string; state: State; set: (next: State) => void; children?: React.ReactNode };

function PriorityStar({ title, state, set, children }: StarProps) {
  const isOn = state === "priority";
  return (
    <Toggle variant="section" aria-label={`Priority: ${title}`} pressed={isOn} onPressedChange={(on) => set(on ? "priority" : null)}>
      <Star aria-hidden className={isOn ? "fill-current" : undefined} />
      {children}
    </Toggle>
  );
}

export function PriorityToggle(props: Props) {
  const [state, set] = useTopicState(props);
  return (
    <PriorityStar title={props.title} state={state} set={set}>
      Priority
    </PriorityStar>
  );
}

/** Whether a topic comes up as a tutorial, and whether it comes first. */
export function TopicControls(props: Props) {
  const [state, set] = useTopicState(props);
  return (
    <div className="flex items-center gap-3 py-1">
      <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 leading-snug">
        <Checkbox aria-label={props.title} checked={state !== "off"} onCheckedChange={(on) => set(on ? null : "off")} />
        <span className="min-w-0 break-words">{props.title}</span>
      </label>
      <PriorityStar title={props.title} state={state} set={set} />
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
