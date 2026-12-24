/** Allowed values and defaults of the user settings, for the database and for forms. */
export const levels = ["junior", "mid", "senior"] as const;
export const modes = ["quiz", "flash"] as const;
export const defaultTimezone = "Europe/Zagreb";

export type Level = (typeof levels)[number];
export type Mode = (typeof modes)[number];
