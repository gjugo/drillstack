import { env } from "@/config/env";
import { site } from "@/config/site";

export type Mail = { to: string; subject: string; text: string; html?: string };

/** Safe to log: it never contains the text, which may hold a sign-in link. */
export class MailError extends Error {}

/** Sends one e-mail through Resend. */
export async function sendMail(mail: Mail, { apiKey, from }: { apiKey: string; from: string }) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "User-Agent": site.name, // Resend refuses requests without one
    },
    body: JSON.stringify({ from, ...mail }),
    signal: AbortSignal.timeout(10_000),
  });
  if (response.ok) return;
  const { name } = (await response.json().catch(() => ({}))) as { name?: unknown };
  throw new MailError(`Resend answered ${response.status} ${String(name ?? "")}`.trim());
}

/** The same with the settings of this server. Null if it has no e-mail service. */
export function mailer() {
  const { RESEND_API_KEY: apiKey, EMAIL_FROM: from } = env();
  return apiKey ? (mail: Mail) => sendMail(mail, { apiKey, from }) : null;
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export const linkMail = ({ email, url }: { email: string; url: string }): Mail => ({
  to: email,
  subject: `Sign in to ${site.name}`,
  text: `Open this link to sign in to ${site.name}. It works once and is valid for 5 minutes.\n\n${url}\n\nIf you did not ask for it, ignore this e-mail.`,
  html:
    `<p>Open this link to sign in to ${site.name}. It works once and is valid for 5 minutes.</p>` +
    `<p><a href="${escapeHtml(url)}">Sign in to ${site.name}</a></p>` +
    `<p>If you did not ask for it, ignore this e-mail.</p>`,
});
