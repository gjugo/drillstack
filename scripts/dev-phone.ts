/** `pnpm dev`, but for a phone in the same Wi-Fi. Sign-in links are also printed as a QR code. */
import { spawn } from "node:child_process";
import { networkInterfaces } from "node:os";

import { isPrivateHost } from "../src/lib/private-host";

const addresses = Object.entries(networkInterfaces())
  .flatMap(([name, list = []]) => list.map((a) => ({ ...a, name })))
  .filter((a) => a.family === "IPv4" && !a.internal && isPrivateHost(a.address))
  // Wi-Fi and cable come before the bridges of Docker and virtual machines.
  .sort((a, b) => Number(/^(en|eth|wl)/.test(b.name)) - Number(/^(en|eth|wl)/.test(a.name)));
if (!addresses.length) {
  console.error("This computer has no address in a private network. Is the Wi-Fi on?");
  process.exit(1);
}

const url = `http://${addresses[0].address}:3000`;
console.log(`Open ${url} on your phone, and on this computer too.\n`);
const server = spawn("next", ["dev", "--port", "3000"], {
  stdio: "inherit",
  env: { ...process.env, BETTER_AUTH_URL: url },
});
server.on("exit", (code) => process.exit(code ?? 0));
