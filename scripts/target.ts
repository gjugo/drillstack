import { createInterface } from "node:readline/promises";

import { isLocalDatabase, loadEnv } from "./env";

export const targets = ["local", "production"] as const;
export type Target = (typeof targets)[number];

/** Which database an import writes to. Throws if the address does not fit the target. */
export function databaseFor(target: string, source: Record<string, string | undefined>) {
  if (!targets.includes(target as Target)) throw new Error(`Unknown target. Use one of: ${targets.join(", ")}.`);
  const url = source.DATABASE_URL_UNPOOLED || source.DATABASE_URL;
  if (!url || !URL.canParse(url)) throw new Error("DATABASE_URL is missing or not an address.");
  if (target === "local" && !isLocalDatabase(url))
    throw new Error("DATABASE_URL does not point to localhost. For the real database use --target production.");
  if (target === "production" && isLocalDatabase(url)) throw new Error("DATABASE_URL points to localhost, not to production.");
  return url;
}

/** Local settings must not mix with those of production. */
export function loadTarget(target: string) {
  if (target === "local") loadEnv();
  return databaseFor(target, process.env);
}

/** Somebody at the keyboard has to type the name of the server. */
export async function confirmProduction(url: string, what: string) {
  const { hostname, pathname } = new URL(url);
  if (!process.stdin.isTTY) throw new Error("An import into production needs a terminal, to ask for confirmation.");
  console.log(`\nThis writes into PRODUCTION.\n  Server:   ${hostname}\n  Database: ${pathname.slice(1)}\n  Import:   ${what}\n`);
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await terminal.question('Type "production" to go on: ');
  terminal.close();
  if (answer.trim() !== "production") throw new Error("Cancelled. Nothing was changed.");
}
