import type { SoonId } from "@/config/features";

import { SoonButton } from "./soon-button";

/** At most one per screen, below the active buttons. */
export function SoonRow({ features }: { features: SoonId[] }) {
  return (
    <div className="flex flex-wrap gap-2" data-no-read>
      {features.map((id) => (
        <SoonButton key={id} feature={id} />
      ))}
    </div>
  );
}
