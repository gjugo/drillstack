import { cn } from "@/lib/utils";

/** A bar that fills from 0 to 1. The numbers stand next to it as text. */
export function Bar({ share, className, fill = "bg-section" }: { share: number; className?: string; fill?: string }) {
  return (
    <span aria-hidden className={cn("block h-2.5 overflow-hidden bg-foreground/12", className)}>
      <span className={cn("block h-full transition-[width]", fill)} style={{ width: `${share * 100}%` }} />
    </span>
  );
}
