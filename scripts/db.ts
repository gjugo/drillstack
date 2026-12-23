import { spawnSync } from "node:child_process";

import { ensureEnvFile, isLocalDatabase, loadEnv } from "./env";

function run(command: string, ...args: string[]) {
  const { status } = spawnSync(command, args, { stdio: "inherit" });
  if (status !== 0) process.exit(status ?? 1);
}

function up() {
  run("docker", "compose", "up", "-d", "--wait");
}

function requireLocal(...urls: (string | undefined)[]) {
  if (urls.every(isLocalDatabase)) return;
  console.error(`db:${action} refused: the database is not on localhost.`);
  process.exit(1);
}

ensureEnvFile();
loadEnv();

const action = process.argv[2];
if (action === "up") {
  // The migrations run next, on this address.
  requireLocal(process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL);
  up();
} else if (action === "stop") {
  run("docker", "compose", "stop");
} else if (action === "reset") {
  requireLocal(process.env.DATABASE_URL, process.env.DATABASE_URL_UNPOOLED);
  run("docker", "compose", "down", "-v");
  up();
} else {
  console.error("Usage: tsx scripts/db.ts up|stop|reset");
  process.exit(1);
}
