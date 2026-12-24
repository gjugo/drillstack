export type Limit = { max: number; /** in seconds */ window: number };

/** What one person may do. Better Auth has its own limits per network address. */
export const limits = {
  /** Sign-in links asked for from one network, for any address. */
  network: { max: 20, window: 60 * 60 },
  /** Links to one mailbox. Well above `network`, or a single stranger could lock somebody out. */
  link: { max: 60, window: 60 * 60 },
  /** Everything the pages save. */
  action: { max: 120, window: 60 },
  mcp: { max: 120, window: 60 },
  export: { max: 10, window: 60 * 60 },
  /** E-mails to the admin about one error, and about all of them. */
  sameError: { max: 1, window: 60 * 60 },
  errorMail: { max: 10, window: 24 * 60 * 60 },
} satisfies Record<string, Limit>;
