"use client";

import { useEffect } from "react";

import { authClient } from "@/lib/auth-client";

const pause = 60 * 60 * 1000;

/**
 * Renews the session and its cookie on each visit, also in a tab that stays
 * open. Without it the cookie ends 7 days after the sign-in, and a guest has no
 * other way back to their progress.
 */
export function StaySignedIn() {
  useEffect(() => {
    let last = 0;
    const renew = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < pause) return;
      last = Date.now();
      // `keepalive`: if the page is left at once, the cookie still arrives. Otherwise only the database would be renewed.
      // Nothing to tell the user if it fails: the next visit tries again.
      authClient.getSession({ fetchOptions: { keepalive: true } }).catch(() => {});
    };
    renew();
    document.addEventListener("visibilitychange", renew);
    return () => document.removeEventListener("visibilitychange", renew);
  }, []);
  return null;
}
