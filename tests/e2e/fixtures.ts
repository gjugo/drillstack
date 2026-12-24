import { randomUUID } from "node:crypto";

import { test as base, expect, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";

import * as schema from "@/db/schema";
import { createAuth } from "@/services/auth";

import { authSecret, baseURL, databaseUrl } from "./env";

type Db = ReturnType<typeof connect>;
const connect = () => drizzle(databaseUrl, { schema });

/** `signedInPage` belongs to a new `user`, so every test has its own day. */
export const test = base.extend<{ user: { id: string }; signedInPage: Page }, { db: Db }>({
  db: [
    async ({}, use) => {
      const db = connect();
      await use(db);
      await db.$client.end();
    },
    { scope: "worker" },
  ],
  user: async ({ db, context }, provide) => {
    const email = `${randomUUID()}@example.com`;
    let link = "";
    const auth = createAuth(db, { baseURL, secret: authSecret, adminEmail: email, sendLink: ({ url }) => void (link = url) });
    await auth.handler(
      new Request(`${baseURL}/api/auth/sign-in/magic-link`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: baseURL },
        body: JSON.stringify({ email, callbackURL: "/home" }),
      }),
    );
    const response = await auth.handler(new Request(link));
    await context.addCookies(
      response.headers.getSetCookie().map((cookie) => {
        const [pair] = cookie.split(";");
        const at = pair.indexOf("=");
        return { name: pair.slice(0, at), value: pair.slice(at + 1), url: baseURL };
      }),
    );
    const [{ id }] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.email, email));
    await provide({ id });
  },
  // `user` comes first: it signs the browser in
  signedInPage: async ({ user, page }, provide) => provide(user && page),
});

export { expect };

/** Clicks until the page has reacted: before hydration a click does nothing. */
export async function clickUntil(page: Page, name: string | RegExp, result: () => Promise<void>) {
  await expect(async () => {
    const button = page.getByRole("button", { name }).first();
    if (await button.isVisible()) await button.click({ timeout: 1000 });
    await result();
  }).toPass({ timeout: 15_000 });
}
