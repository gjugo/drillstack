import { cn } from "@/lib/utils";

/** One cell for each question or step of a task, in the colour of the text around it. A new one fills from the left. The numbers stand next to it as text. */
export const StepsBar = ({ done, total }: { done: number; total: number }) => (
  <span aria-hidden className={cn("flex h-2.5", total > 24 ? "gap-px" : "gap-1")}>
    {Array.from({ length: total }, (_, i) => (
      <span key={i} className="relative flex-1 bg-current/25">
        <span className={cn("absolute inset-0 origin-left bg-current transition-[scale] duration-200", i >= done && "scale-x-0")} />
      </span>
    ))}
  </span>
);
