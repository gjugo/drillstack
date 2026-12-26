export type Limit = { max: number; /** in seconds */ window: number };

const day = 24 * 60 * 60;

/** What one person may do. Better Auth has its own limits per network address. */
export const limits = {
  /** Sign-in links asked for from one network, for any address. */
  network: { max: 20, window: day },
  /** New guests from one network. A classroom or an office shares one address. */
  guest: { max: 20, window: day },
  /**
   * Links to one mailbox. Well above `network`, or a single stranger could lock somebody out.
   * Together with `errorMail` and `registrationMail` below the 100 e-mails a day of Resend's free plan, except around the end of a window.
   */
  link: { max: 60, window: day },
  /** Everything the pages save. */
  action: { max: 120, window: 60 },
  mcp: { max: 120, window: 60 },
  export: { max: 10, window: 60 * 60 },
  /** E-mails to the admin about one error, and about all of them. */
  sameError: { max: 1, window: 60 * 60 },
  errorMail: { max: 10, window: day },
  /** E-mails to the admin about new accounts. */
  registrationMail: { max: 20, window: day },
} satisfies Record<string, Limit>;
