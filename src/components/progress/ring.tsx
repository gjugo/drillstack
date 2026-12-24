import { cn } from "@/lib/utils";

const radius = 22;
const length = 2 * Math.PI * radius;

/** A ring that fills from 0 to 1, with something in the middle. */
export function Ring({ share, className, children }: { share: number; className?: string; children?: React.ReactNode }) {
  return (
    <span className={cn("relative grid size-13 place-items-center", className)}>
      <svg viewBox="0 0 52 52" aria-hidden className="absolute inset-0 -rotate-90">
        <circle cx={26} cy={26} r={radius} className="fill-none stroke-muted" strokeWidth={5} />
        {share > 0 && (
          <circle
            cx={26}
            cy={26}
            r={radius}
            className="fill-none stroke-section"
            strokeWidth={5}
            strokeLinecap="round"
            strokeDasharray={`${length * share} ${length}`}
          />
        )}
      </svg>
      <span className="relative">{children}</span>
    </span>
  );
}
