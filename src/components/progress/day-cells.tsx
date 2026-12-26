import { sections, type SectionId } from "@/config/sections";
import { cn } from "@/lib/utils";

/** The five parts of a day as cells, in colour when they are done. The numbers stand next to them as text. */
export const DayCells = ({ done, className }: { done?: ReadonlySet<SectionId>; className?: string }) => (
  <span aria-hidden className="flex">
    {sections.map(({ id }) => (
      <span key={id} data-section={id} className={cn("border-y border-l border-background last:border-r", className, done?.has(id) ? "bg-band" : "bg-foreground/15")} />
    ))}
  </span>
);
