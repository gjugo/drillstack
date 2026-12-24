import { cn } from "@/lib/utils";

const sizes = { md: "text-xl", lg: "text-2xl", xl: "text-3xl" };

/** A few large numbers with their names. */
export function Figures({ items, size = "lg", className }: { items: { label: string; value: React.ReactNode }[]; size?: keyof typeof sizes; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-3 gap-3", className)}>
      {items.map(({ label, value }) => (
        <div key={label} className="flex flex-col-reverse">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className={cn("font-semibold tabular-nums", sizes[size])}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
