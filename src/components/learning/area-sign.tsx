"use client";

import { Minus, Plus } from "lucide-react";
import { useLinkStatus } from "next/link";

import { cn } from "@/lib/utils";

/** The sign of an area, inside its link. It changes with the tap and pulses until the server has answered. */
export function AreaSign({ isOpen }: { isOpen: boolean }) {
  const { pending } = useLinkStatus();
  const Sign = isOpen !== pending ? Minus : Plus;
  return <Sign aria-hidden data-pending={pending || undefined} className={cn("size-5 shrink-0 stroke-3 text-section", pending && "animate-pulse")} />;
}
