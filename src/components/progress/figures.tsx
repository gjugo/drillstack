import { cn } from "@/lib/utils";

const sizes = { md: "text-2xl", lg: "text-3xl", xl: "text-4xl md:text-5xl" };

/** A few large numbers with their names. */
export function Figures({ items, size = "lg", className }: { items: { label: string; value: React.ReactNode }[]; size?: keyof typeof sizes; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-3 gap-3", className)}>
      {items.map(({ label, value }) => (
        <div key={label} className="flex flex-col-reverse justify-end gap-1">
          <dt className="leading-tight">{label}</dt>
          <dd className={cn("leading-none font-extrabold tracking-[-0.04em] tabular-nums", sizes[size])}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
