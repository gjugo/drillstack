import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const file = ".env.local";

/** Loads .env.local. Variables that are already set win. */
export function loadEnv() {
  if (existsSync(file)) process.loadEnvFile(file);
}

/** Creates .env.local on a fresh checkout, with its own secret. */
export function ensureEnvFile() {
  if (existsSync(file)) return;
  const secret = randomBytes(32).toString("base64");
  writeFileSync(
    file,
    readFileSync(".env.example", "utf8").replace(
      /^BETTER_AUTH_SECRET=$/m,
      `BETTER_AUTH_SECRET=${secret}`,
    ),
  );
  console.log(`Created ${file}. Set ADMIN_EMAIL in it before you sign in.`);
}

export function isLocalDatabase(url: string | undefined) {
  if (!url || !URL.canParse(url)) return false;
  const { hostname, searchParams } = new URL(url);
  // The driver prefers ?host= to the address itself.
  return !searchParams.has("host") && ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
}
