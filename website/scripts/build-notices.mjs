// Collects the license texts of the code shipped to browsers into public/third-party-notices.txt.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const repository = join(root, "..");
// font-decision: Hudson Aikins, 2026-12-28, OFL-1.1, Vercel with basement.studio
const shipped = [
  "react", "react-dom", "@base-ui/react", "motion", "@number-flow/react", "lucide-react",
  "@paper-design/shaders-react", "@fontsource-variable/instrument-sans", "@fontsource-variable/geist-mono",
  "tailwindcss", "tw-animate-css", "clsx", "tailwind-merge", "class-variance-authority", "astro", "posthog-js",
];
// Build tools whose own dependency trees are not shipped.
const shallow = new Set(["astro", "tailwindcss", "tw-animate-css"]);

const noticeFiles = (dir) =>
  readdirSync(dir).filter((name) => /^(licen[cs]e|copying|notice)(\.(md|txt))?$/i.test(name)).sort();

function findPackage(name, from) {
  for (let dir = from; ; dir = dirname(dir)) {
    const candidate = join(dir, "node_modules", name);
    if (existsSync(join(candidate, "package.json"))) return candidate;
    if (dir === root || dirname(dir) === dir) return null;
  }
}

const seen = new Map();
function visit(name, from) {
  const dir = findPackage(name, from);
  if (!dir || seen.has(dir)) return;
  const manifest = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  seen.set(dir, manifest);
  if (shallow.has(name) || name.startsWith("@types/")) return;
  for (const dep of Object.keys(manifest.dependencies ?? {})) visit(dep, dir);
}
for (const name of shipped) visit(name, root);

const sections = [];
const add = (title, text) => sections.push(`${"=".repeat(72)}\n${title}\n${"=".repeat(72)}\n\n${text.trim()}\n`);

add("shadcn/ui components (https://github.com/shadcn-ui/ui)", readFileSync(join(root, "licenses/shadcn-ui.txt"), "utf8"));
add("coss ui components (https://github.com/cosscom/ui)", readFileSync(join(root, "licenses/coss-ui.txt"), "utf8"));

for (const [dir, manifest] of [...seen].sort((a, b) => a[1].name.localeCompare(b[1].name))) {
  if (manifest.name.startsWith("@types/")) continue;
  const files = noticeFiles(dir);
  const text = files.length ? files.map((file) => readFileSync(join(dir, file), "utf8")).join("\n\n") : `License: ${manifest.license ?? "see package"}`;
  add(`${manifest.name} ${manifest.version}`, text);
}

const modules = execFileSync("go", ["list", "-deps", "-f", "{{with .Module}}{{if not .Main}}{{.Path}} {{.Version}} {{.Dir}}{{end}}{{end}}", "."], {
  cwd: repository,
  env: { ...process.env, GOOS: "js", GOARCH: "wasm", CGO_ENABLED: "0" },
  encoding: "utf8",
});
for (const line of [...new Set(modules.split("\n").filter(Boolean))].sort()) {
  const [path, version, dir] = line.split(" ");
  const files = noticeFiles(dir);
  if (files.length) add(`${path} ${version}`, files.map((file) => readFileSync(join(dir, file), "utf8")).join("\n\n"));
}

writeFileSync(join(root, "public/third-party-notices.txt"), `Third-party software used by the ProfitCtl website\n\n${sections.join("\n")}`);
console.log(`Wrote ${sections.length} third-party notices.`);
