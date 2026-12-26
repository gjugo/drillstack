import { cn } from "@/lib/utils";

/** One cell for each question or step of a task, in the colour of the text around it. The numbers stand next to it as text. */
export const StepsBar = ({ done, total }: { done: number; total: number }) => (
  <span aria-hidden className={cn("flex h-2.5", total > 24 ? "gap-px" : "gap-1")}>
    {Array.from({ length: total }, (_, i) => (
      <span key={i} className={cn("flex-1 transition-colors", i < done ? "bg-current" : "bg-current/25")} />
    ))}
  </span>
);
