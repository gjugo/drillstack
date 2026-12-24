import { EventEmitter } from "node:events";

import { expect, test, vi } from "vitest";

import { getDb } from "@/db/client";

vi.mock("@/config/env", () => ({ env: () => ({ DATABASE_URL: "postgres://localhost/unused" }) }));

test("a connection that is lost does not end the process, whether it is idle or in a transaction", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const { $client: pool } = getDb() as unknown as { $client: EventEmitter };
  const client = new EventEmitter();
  pool.emit("connect", client);
  // Without a listener, both would throw.
  expect(() => client.emit("error", new Error("lost"))).not.toThrow();
  expect(() => pool.emit("error", new Error("lost"))).not.toThrow();
  log.mockRestore();
});
