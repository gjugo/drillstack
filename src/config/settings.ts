/** Allowed values and defaults, for the database, the services and the forms. */
export const levels = ["junior", "mid", "senior"] as const;
export const modes = ["quiz", "flash"] as const;
export const areas = ["quiz", "tutorial", "code", "design"] as const;
export const contentKinds = ["tutorial", "code", "design"] as const;
/** What can be explained once more. */
export const sourceTypes = ["question", ...contentKinds] as const;
/** What the daily refill writes. */
export const contentTypes = [...sourceTypes, "explanation"] as const;
export const quizKinds = ["daily", "mix"] as const;
export const topicStates = ["off", "priority"] as const;
export const maxReportLength = 1000;
/** Notes on one phase of a design practice. */
export const maxNotesLength = 5000;
export const defaultTimezone = "Europe/Zagreb";

export type SourceType = (typeof sourceTypes)[number];
export type ContentType = (typeof contentTypes)[number];
export type Level = (typeof levels)[number];
export type Mode = (typeof modes)[number];

/** How long an invited person can take to register. */
export const invitationDays = 30;
