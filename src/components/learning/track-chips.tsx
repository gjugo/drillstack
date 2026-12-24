"use client";

import { chooseTrackAction } from "@/app/(app)/actions";
import { Toggle } from "@/components/ui/toggle";
import { useOptimisticAction } from "@/lib/use-action";
import type { Area } from "@/services/choices";

type Track = { id: string; title: string; isChosen: boolean; note?: string };
type Change = Pick<Track, "id" | "isChosen">;

/** The areas that take turns. Every tap is saved; at least one stays chosen. */
export function TrackChips({ area, tracks, label = "Areas" }: { area: Area; tracks: Track[]; label?: string }) {
  const [shown, choose] = useOptimisticAction(
    tracks,
    ({ id, isChosen }: Change) => chooseTrackAction({ area, trackId: id, isChosen }),
    (now, change) => now.map((t) => (t.id === change.id ? { ...t, ...change } : t)),
  );
  return <TrackToggles tracks={shown} label={label} onChange={choose} />;
}

type TogglesProps = { tracks: Track[]; label: string; onChange: (change: Change) => void };

export function TrackToggles({ tracks, label, onChange }: TogglesProps) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {tracks.map(({ id, title, isChosen, note }) => (
        <Toggle
          key={id}
          variant="section"
          className="h-auto min-h-11 flex-col items-start gap-0 py-1.5"
          pressed={isChosen}
          onPressedChange={(isChosen) => onChange({ id, isChosen })}
        >
          {title}
          {note && <span className="text-xs font-normal">{note}</span>}
        </Toggle>
      ))}
    </div>
  );
}
