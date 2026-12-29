import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { nativeTarget } from "../lib/platform.js";

const output = fileURLToPath(new URL("../native/", import.meta.url));
const repository = fileURLToPath(new URL("../../../", import.meta.url));
const { extension } = nativeTarget();

for (const [name, source] of [["profitctl", "."], ["profitctl-standards", "./scripts/judge_cost_standards.go"]]) {
  const file = join(output, name + extension);
  const result = spawnSync("go", ["build", "-trimpath", "-o", file, source], { cwd: repository, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
  console.log(`Built ${file}`);
}
