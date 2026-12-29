"use client";

import { createContext } from "react";

import type { Step } from "@/domain/ask-prompt";

/** The step of the lesson on the screen, for what stands below all steps. */
export const CurrentStep = createContext<Step | null>(null);
