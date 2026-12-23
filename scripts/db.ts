import { spawnSync } from "node:child_process";

import { ensureEnvFile, isLocalDatabase, loadEnv } from "./env";

function run(command: string, ...args: string[]) {
  const { status } = spawnSync(command, args, { stdio: "inherit" });
  if (status !== 0) process.exit(status ?? 1);
}

function up() {
  run("docker", "compose", "up", "-d", "--wait");
}

ensureEnvFile();
loadEnv();

const action = process.argv[2];
if (action === "up") {
  up();
} else if (action === "stop") {
  run("docker", "compose", "stop");
} else if (action === "reset") {
  const urls = [process.env.DATABASE_URL, process.env.DATABASE_URL_UNPOOLED];
  if (!urls.every(isLocalDatabase)) {
    console.error("db:reset refused: the database is not on localhost.");
    process.exit(1);
  }
  run("docker", "compose", "down", "-v");
  up();
} else {
  console.error("Usage: tsx scripts/db.ts up|stop|reset");
  process.exit(1);
}
