import { expect, test } from "vitest";

import { isPrivateHost } from "./private-host";

test("only this computer and private networks count as private", () => {
  for (const host of ["localhost", "127.0.0.1", "10.1.2.3", "192.168.1.20", "172.16.0.1", "172.31.9.9"])
    expect(isPrivateHost(host), host).toBe(true);
  for (const host of ["drillstack.app", "8.8.8.8", "172.15.0.1", "172.32.0.1", "192.169.1.1", "10.evil.com", "192.168.1.1.evil.com", "localhost.evil.com"])
    expect(isPrivateHost(host), host).toBe(false);
});
