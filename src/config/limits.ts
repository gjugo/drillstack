export type Limit = { max: number; /** in seconds */ window: number };

/** What one person may do. Better Auth has its own limits per network address. */
export const limits = {
  /** Sign-in links to one address, whoever asks for them. */
  link: { max: 10, window: 60 * 60 },
  /** Everything the pages save. */
  action: { max: 120, window: 60 },
  mcp: { max: 120, window: 60 },
  export: { max: 10, window: 60 * 60 },
} satisfies Record<string, Limit>;
