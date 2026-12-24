import type { SectionId } from "@/config/sections";
import { cn } from "@/lib/utils";

/** The column every screen lives in. With a section, everything inside gets its colour. */
export function Page({ section, className, ...props }: React.ComponentProps<"main"> & { section?: SectionId }) {
  return <main data-section={section} className={cn("mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6", className)} {...props} />;
}

export const PageTitle = (props: React.ComponentProps<"h1">) => <h1 className="text-2xl font-semibold tracking-tight" {...props} />;
