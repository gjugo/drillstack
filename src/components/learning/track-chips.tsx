"use client";

import { useOptimistic } from "react";

import { chooseTrackAction } from "@/app/(app)/actions";
import { Toggle } from "@/components/ui/toggle";
import { useAction } from "@/lib/use-action";
import type { Area } from "@/services/choices";

type Track = { id: string; title: string; isChosen: boolean; note?: string };

/** The areas that take turns. At least one stays chosen. */
export function TrackChips({ area, tracks, label = "Areas" }: { area: Area; tracks: Track[]; label?: string }) {
  const { run } = useAction({ allowMore: true });
  const [shown, change] = useOptimistic(tracks, (now, next: { id: string; isChosen: boolean }) =>
    now.map((t) => (t.id === next.id ? { ...t, ...next } : t)),
  );
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {shown.map(({ id, title, isChosen, note }) => (
        <Toggle
          key={id}
          variant="section"
          className="h-auto min-h-11 flex-col items-start gap-0 py-1.5"
          pressed={isChosen}
          onPressedChange={(next) =>
            run(() => {
              change({ id, isChosen: next });
              return chooseTrackAction({ area, trackId: id, isChosen: next });
            })
          }
        >
          {title}
          {note && <span className="text-xs font-normal">{note}</span>}
        </Toggle>
      ))}
    </div>
  );
}
