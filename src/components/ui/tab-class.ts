import { cn } from "cn";

/** One look for tabs that change the page (LinkTabs) and tabs that change a part of it (ui/tabs). */
export const tabClass = (isCurrent: boolean) =>
  cn(
    "flex min-h-12 flex-1 items-center justify-center px-2 text-center leading-tight font-bold outline-current -outline-offset-4",
    isCurrent ? "bg-foreground text-background" : "hover:bg-muted active:bg-press",
  );
