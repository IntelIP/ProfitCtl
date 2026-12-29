import assert from "node:assert/strict";
import { test } from "node:test";
import { nativeTarget, nativeTargets } from "../lib/platform.js";

test("maps npm platforms to ProfitCtl release archives", () => {
  assert.equal(nativeTarget("darwin", "arm64").package, "profitctl-darwin-arm64");
  assert.equal(nativeTarget("linux", "x64").archive, "linux_amd64");
  assert.equal(nativeTargets.length, 4);
});

test("rejects platforms without an npm package", () => {
  assert.throws(() => nativeTarget("win32", "x64"), /does not support win32/);
  assert.throws(() => nativeTarget("freebsd", "x64"), /does not support freebsd/);
});
