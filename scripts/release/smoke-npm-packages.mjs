// Serve packed npm packages from a local registry, then install ProfitCtl the
// way a user would with each package manager on this machine.
import { execFile, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const directory = resolve(process.argv[2]);
const managers = process.argv.slice(3);
const tarballs = new Map(readdirSync(directory).filter((file) => file.endsWith(".tgz")).map((file) => {
  const data = readFileSync(join(directory, file));
  const manifest = JSON.parse(execFileSync("tar", ["-xzOf", join(directory, file), "package/package.json"]));
  return [manifest.name, { file, data, manifest }];
}));
const { version } = tarballs.get("profitctl").manifest;
const requested = new Set();

const server = createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname.slice(1));
  const tarball = [...tarballs.values()].find(({ file }) => path === `tarballs/${file}`);
  if (tarball) {
    requested.add(tarball.manifest.name);
    return response.end(tarball.data);
  }
  const entry = tarballs.get(path);
  if (!entry) return response.writeHead(404).end("{}");
  const dist = {
    tarball: `http://127.0.0.1:${server.address().port}/tarballs/${entry.file}`,
    integrity: `sha512-${createHash("sha512").update(entry.data).digest("base64")}`,
    shasum: createHash("sha1").update(entry.data).digest("hex"),
  };
  response.setHeader("Content-Type", "application/json");
  response.end(JSON.stringify({ name: path, "dist-tags": { latest: version }, versions: { [version]: { ...entry.manifest, dist } } }));
});
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));

const commands = {
  npm: ["install", "-g", "profitctl"],
  pnpm: ["add", "-g", "profitctl"],
  bun: ["add", "-g", "profitctl"],
};
try {
  for (const manager of managers) {
    const home = mkdtempSync(join(tmpdir(), `profitctl-${manager}-`));
    const pnpmHome = join(home, "pnpm");
    mkdirSync(join(pnpmHome, "bin"), { recursive: true });
    writeFileSync(join(home, ".npmrc"), `registry=http://127.0.0.1:${server.address().port}/\n`);
    const env = {
      HOME: home, USERPROFILE: home, TMPDIR: tmpdir(), CI: "1",
      PATH: [pnpmHome, join(pnpmHome, "bin"), process.env.PATH, dirname(process.execPath)].join(delimiter),
      npm_config_cache: join(home, "npm-cache"),
      npm_config_store_dir: join(home, "pnpm-store"),
      PNPM_HOME: pnpmHome,
      // Set each Bun folder: a wrapper script can override BUN_INSTALL.
      BUN_INSTALL_GLOBAL_DIR: join(home, "bun/global"),
      BUN_INSTALL_BIN: join(home, "bun/bin"),
      BUN_INSTALL_CACHE_DIR: join(home, "bun-cache"),
      ...(manager === "npm" ? { npm_config_prefix: join(home, "npm") } : {}),
    };
    requested.clear();
    try {
      await run(manager, commands[manager], { env, cwd: home });
      const program = [join(home, "npm/bin/profitctl"), join(pnpmHome, "profitctl"), join(pnpmHome, "bin/profitctl"), join(home, "bun/bin/profitctl")].find(existsSync);
      if (!program) throw new Error(`${manager} did not add a profitctl command`);
      const { stdout } = await run(program, ["--version"], { env });
      if (stdout.trim() !== `profitctl v${version}`) throw new Error(`unexpected version: ${stdout}`);
      const failed = await run(program, ["validate", "-f", "missing.yml"], { env, cwd: home }).then(() => 0, (error) => error.code);
      if (!failed) throw new Error("the launcher must pass on a failing exit code");
      await run(program, ["skill", "install"], { env });
      for (const client of [".codex", ".claude"]) {
        const bin = join(home, client, "skills/profitctl-cost-aware/bin");
        await run(join(bin, "profitctl"), ["--version"], { env });
        if (!existsSync(join(bin, "profitctl-standards"))) throw new Error(`${client} skill is incomplete`);
      }
      if (requested.size !== 2) throw new Error(`expected the launcher and one platform package, got ${[...requested]}`);
      console.log(`${manager} ${commands[manager].join(" ")}: ${stdout.trim()}, exit codes, skill and single platform download verified`);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  }
} finally {
  server.closeAllConnections();
  server.close();
}
