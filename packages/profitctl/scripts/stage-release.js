// Lay out one npm package per platform, plus the launcher that depends on them.
import { execFileSync } from "node:child_process";
import { chmodSync, cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { nativeTargets } from "../lib/platform.js";

const [tag, releaseDirectory, stageDirectory] = process.argv.slice(2);
const version = tag.replace(/^v/, "");
const source = fileURLToPath(new URL("../", import.meta.url));
const license = fileURLToPath(new URL("../../../LICENSE", import.meta.url));
const { private: _private, scripts: _scripts, ...launcher } = JSON.parse(readFileSync(join(source, "package.json"), "utf8"));

const writeManifest = (directory, manifest) =>
  writeFileSync(join(directory, "package.json"), `${JSON.stringify(manifest, null, 2)}\n`);

for (const target of nativeTargets) {
  const directory = join(stageDirectory, target.package);
  const programs = join(directory, "bin");
  mkdirSync(programs, { recursive: true });
  const root = `profitctl_${tag}_${target.archive}`;
  const names = ["profitctl", "profitctl-standards"].map((name) => name + target.extension);
  const members = names.map((name) => `${root}/${name}`);
  if (target.os === "win32") {
    execFileSync("unzip", ["-qj", join(releaseDirectory, `${root}.zip`), ...members, "-d", programs]);
  } else {
    execFileSync("tar", ["-xzf", join(releaseDirectory, `${root}.tar.gz`), "-C", programs, "--strip-components=1", ...members]);
  }
  for (const name of names) chmodSync(join(programs, name), 0o755);
  cpSync(license, join(directory, "LICENSE"));
  writeFileSync(join(directory, "README.md"), `# ${target.package}\n\nThe ${target.os} ${target.cpu} program for [ProfitCtl](https://www.npmjs.com/package/profitctl). Install \`profitctl\` instead of this package.\n`);
  writeManifest(directory, {
    name: target.package,
    version,
    description: `ProfitCtl for ${target.os} ${target.cpu}`,
    license: launcher.license,
    homepage: launcher.homepage,
    repository: launcher.repository,
    os: [target.os],
    cpu: [target.cpu],
    files: ["bin"],
    preferUnplugged: true,
  });
}

const directory = join(stageDirectory, "profitctl");
mkdirSync(directory);
for (const name of ["bin/profitctl.js", "lib/platform.js", "README.md"]) cpSync(join(source, name), join(directory, name));
cpSync(license, join(directory, "LICENSE"));
writeManifest(directory, {
  ...launcher,
  version,
  optionalDependencies: Object.fromEntries(nativeTargets.map((target) => [target.package, version])),
});
