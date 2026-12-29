#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { nativeTarget } from "../lib/platform.js";

function fail(message) {
  console.error(message);
  process.exit(1);
}

function findProgram() {
  const target = nativeTarget();
  const program = `profitctl${target.extension}`;
  // A source checkout runs the program from `npm run build:native`.
  const local = fileURLToPath(new URL(`../native/${program}`, import.meta.url));
  if (existsSync(local)) return local;
  try {
    const manifest = createRequire(import.meta.url).resolve(`${target.package}/package.json`);
    return join(dirname(manifest), "bin", program);
  } catch {
    throw new Error(`ProfitCtl could not find ${target.package}. Reinstall ProfitCtl without --omit=optional or --no-optional.`);
  }
}

let program;
try {
  program = findProgram();
} catch (error) {
  fail(error.message);
}

const result = spawnSync(program, process.argv.slice(2), { stdio: "inherit" });
if (result.error) fail(result.error.message);
if (result.signal) process.kill(process.pid, result.signal);
process.exit(result.status ?? 1);
