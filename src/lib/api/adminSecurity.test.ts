import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { canManageAccounts, hashPassword, verifyPassword } from "./adminSecurity.server";
import { readState, updateState } from "./adminStore.server";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

describe("administrator protection and persistence", () => {
  it("stores salted password hashes and rejects a wrong password", async () => {
    const first = await hashPassword("test-only-password");
    const second = await hashPassword("test-only-password");
    assert.notEqual(first, second);
    assert.equal(await verifyPassword("test-only-password", first), true);
    assert.equal(await verifyPassword("different-password", first), false);
    assert.equal(await verifyPassword("different-password", "invalid"), false);
  });
  it("allows only owners to manage other administrators", () => {
    assert.equal(canManageAccounts("owner"), true);
    assert.equal(canManageAccounts("editor"), false);
  });
  it("persists prices on disk and serializes competing updates", async () => {
    const directory = await mkdtemp(join(tmpdir(), "brandalum-test-"));
    const previous = process.env["BRANDALUM_DATA_DIR"];
    process.env["BRANDALUM_DATA_DIR"] = directory;
    try {
      await Promise.all([
        updateState((s) => {
          s.pricing.handlePrice = 2000;
          s.revision++;
        }),
        updateState((s) => {
          s.revision++;
        }),
      ]);
      const saved = await readState();
      assert.equal(saved.pricing.handlePrice, 2000);
      assert.equal(saved.revision, 2);
    } finally {
      if (previous === undefined) delete process.env["BRANDALUM_DATA_DIR"];
      else process.env["BRANDALUM_DATA_DIR"] = previous;
      await rm(directory, { recursive: true, force: true });
    }
  });
});
