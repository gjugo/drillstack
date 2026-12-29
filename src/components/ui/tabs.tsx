import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cn } from "cn";

import { tabClass } from "./tab-class";

/** Parts that share one place on the page. Views with an address of their own are LinkTabs. */
export const Tabs = ({ className, ...props }: TabsPrimitive.Root.Props) => (
  <TabsPrimitive.Root data-slot="tabs" className={cn("flex flex-col gap-5", className)} {...props} />
);

/** One row, and two columns on a phone. The arrow keys show the next tab at once. */
export const TabsList = ({ className, ...props }: TabsPrimitive.List.Props) => (
  <TabsPrimitive.List data-slot="tabs-list" activateOnFocus className={cn("grid grid-cols-2 border-2 border-foreground sm:flex", className)} {...props} />
);

export const Tab = ({ className, ...props }: Omit<TabsPrimitive.Tab.Props, "className"> & { className?: string }) => (
  <TabsPrimitive.Tab data-slot="tab" className={({ active }) => cn(tabClass(active), className)} {...props} />
);

export const TabsPanel = ({ className, ...props }: TabsPrimitive.Panel.Props) => (
  <TabsPrimitive.Panel data-slot="tabs-panel" className={cn("flex flex-col gap-5", className)} {...props} />
);
