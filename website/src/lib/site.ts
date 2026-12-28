export const site = {
  name: "ProfitCtl",
  version: "v0.1.4",
  origin: import.meta.env.PUBLIC_SITE_ORIGIN || "https://profitctl.com",
  repo: import.meta.env.PUBLIC_REPO_URL || "https://github.com/IntelIP/ProfitCtl",
  tagline: "Know your AI costs before you ship",
  summary:
    "A free local command-line tool for builders shipping AI products. Compare a new feature, price, or contract, and see whether the margin still holds.",
};

const v = site.version;

/** Update this once someone has run the Windows steps on a real PC. */
export const platformSupport = "Installed and tested on macOS and Linux. We have not tested the Windows steps yet.";

const raw = `https://raw.githubusercontent.com/IntelIP/ProfitCtl/${v}`;

export const installCommand = `curl -fsSL https://raw.githubusercontent.com/IntelIP/ProfitCtl/${v}/scripts/install.sh | PROFITCTL_VERSION=${v} bash`;

/** The installer flag that puts the skill in the client running the setup. */
export const installer = (client: "codex" | "claude" | "both" | "none") => `${installCommand} -s -- --skill-client ${client}`;

export const firstComparison = [
  'export PATH="$HOME/.local/bin:$PATH"',
  'mkdir -p "$HOME/profitctl-workspace" && cd "$HOME/profitctl-workspace"',
  `curl -fsSLO ${raw}/examples/website_demo/baseline.yml`,
  `curl -fsSLO ${raw}/examples/website_demo/growth.yml`,
  `curl -fsSLO ${raw}/examples/website_demo/optimized.yml`,
  "profitctl compare baseline.yml growth.yml optimized.yml",
].join("\n");

export const firstComparisonMarkdown = firstComparison.replace(
  "profitctl compare baseline.yml growth.yml optimized.yml",
  "profitctl compare baseline.yml growth.yml optimized.yml --markdown",
);

export const windowsInstall = [
  '$downloads = Join-Path $HOME "Downloads"',
  "New-Item -ItemType Directory -Force -Path $downloads | Out-Null",
  `$zip = Join-Path $downloads "profitctl_${v}_windows_amd64.zip"`,
  `$sums = Join-Path $downloads "profitctl_${v}_SHA256SUMS"`,
  `Invoke-WebRequest -Uri "${site.repo}/releases/download/${v}/profitctl_${v}_windows_amd64.zip" -OutFile $zip`,
  `Invoke-WebRequest -Uri "${site.repo}/releases/download/${v}/SHA256SUMS" -OutFile $sums`,
  `$expected = ((Get-Content $sums) | Where-Object { $_ -match "profitctl_${v}_windows_amd64\\.zip$" }).Split()[0]`,
  "$actual = (Get-FileHash -Algorithm SHA256 -Path $zip).Hash",
  `if ($actual.ToLower() -ne $expected.ToLower()) { throw "SHA256 mismatch for profitctl_${v}_windows_amd64.zip" }`,
  '$dest = Join-Path $HOME "profitctl"',
  "Expand-Archive -Force -Path $zip -DestinationPath $dest",
  `Set-Location (Join-Path $dest "profitctl_${v}_windows_amd64")`,
  ".\\profitctl.exe --version",
].join("\n");

export const pathSetup = 'export PATH="$HOME/.local/bin:$PATH"\ncommand -v profitctl';

/** macOS can kill an installed binary with an invalid signature. A fresh copy runs. */
export const repairInstall = 'cd "$HOME/.local/bin" && cp profitctl .profitctl.tmp && mv -f .profitctl.tmp profitctl';

export const decisionList = 'export PATH="$HOME/.local/bin:$PATH"\nprofitctl decision list --workspace "$HOME/profitctl-workspace"';

export const unixValidate = [
  'export PATH="$HOME/.local/bin:$PATH"',
  'cd "$HOME/profitctl-workspace"',
  "profitctl validate -f baseline.yml",
].join("\n");

export const windowsExtractedDir = `Join-Path $HOME "profitctl\\profitctl_${v}_windows_amd64"`;

export const windowsFirstComparison = [
  `Set-Location (${windowsExtractedDir})`,
  '$profitctl = (Resolve-Path ".\\profitctl.exe").Path',
  '$workspace = Join-Path $HOME "profitctl-workspace"',
  "New-Item -ItemType Directory -Force -Path $workspace | Out-Null",
  "Set-Location $workspace",
  `curl.exe -fsSLO ${raw}/examples/website_demo/baseline.yml`,
  `curl.exe -fsSLO ${raw}/examples/website_demo/growth.yml`,
  `curl.exe -fsSLO ${raw}/examples/website_demo/optimized.yml`,
  "& $profitctl compare baseline.yml growth.yml optimized.yml",
].join("\n");

export const windowsDecisionList = [
  `Set-Location (${windowsExtractedDir})`,
  '$profitctl = (Resolve-Path ".\\profitctl.exe").Path',
  '& $profitctl decision list --workspace (Join-Path $HOME "profitctl-workspace")',
].join("\n");

export const windowsValidate = [
  `Set-Location (${windowsExtractedDir})`,
  '$profitctl = (Resolve-Path ".\\profitctl.exe").Path',
  'Set-Location (Join-Path $HOME "profitctl-workspace")',
  "& $profitctl validate -f baseline.yml",
].join("\n");

export const windowsSkillCopy = [
  `Set-Location (${windowsExtractedDir})`,
  'New-Item -ItemType Directory -Force -Path "$HOME\\.agents\\skills" | Out-Null',
  'New-Item -ItemType Directory -Force -Path "$HOME\\.claude\\skills" | Out-Null',
  'Copy-Item -Recurse -Force ".\\skills\\profitctl-cost-aware" "$HOME\\.agents\\skills\\profitctl-cost-aware"',
  'Copy-Item -Recurse -Force ".\\skills\\profitctl-cost-aware" "$HOME\\.claude\\skills\\profitctl-cost-aware"',
].join("\n");

export const mcpRegistration = [
  'decision_workspace="$HOME/profitctl-workspace"',
  'mkdir -p "$decision_workspace"',
  'codex mcp add profitctl -- "$HOME/.local/bin/profitctl" mcp --decisions --workspace-root "$decision_workspace"',
  'claude mcp add --scope local profitctl -- "$HOME/.local/bin/profitctl" mcp --decisions --workspace-root "$decision_workspace"',
].join("\n");

export const windowsMcpRegistration = [
  `Set-Location (${windowsExtractedDir})`,
  '$decision_workspace = Join-Path $HOME "profitctl-workspace"',
  "New-Item -ItemType Directory -Force -Path $decision_workspace | Out-Null",
  '$profitctl = (Resolve-Path ".\\profitctl.exe").Path',
  'codex mcp add profitctl -- $profitctl mcp --decisions --workspace-root $decision_workspace',
  'claude mcp add --scope local profitctl -- $profitctl mcp --decisions --workspace-root $decision_workspace',
].join("\n");

const indent = (text: string) => text.split("\n").map((line) => `   ${line}`).join("\n");

/** A self-contained prompt a visitor pastes into a coding agent, in the style of Cloudflare's agent setup prompt. */
export const setupPrompt = `Set up ProfitCtl ${v} on my machine by following ${site.origin}/llms.txt.

Ask me before you install software or change my agent configuration. Then do this:

1. If "$HOME/.local/bin/profitctl" --version already prints profitctl ${v}, skip the install because it is already installed. Otherwise run this command, with --skill-client codex in Codex, claude in Claude Code, or none in any other agent.
${indent(installer("codex"))}
   "$HOME/.local/bin/profitctl" --version
   On a Mac, if the version check says killed or prints nothing, replace the file with a fresh copy and check again:
   ${repairInstall}
   On Windows, stop. Tell me the Windows steps have not been tested yet, then give me the PowerShell steps from ${site.origin}/llms.txt.

2. Connect ProfitCtl to the agent you are running in. Run only the line for your client, and run the Claude Code line from my project directory. Confirm it with codex mcp list or claude mcp list.
${indent(mcpRegistration)}

3. Run a first comparison on three example files.
${indent(firstComparison)}
   Expect 66.50% operating margin on baseline, -29.50% on growth and 60.50% on optimized. It exits with code 1 because growth misses the 60% target. That is the expected result, not a broken install.
   Explain it to me in plain words: 1,000 users pay $20 a month. Growing from 60 to 300 web research requests per user breaks the margin, and cutting the request cost from $0.08 to $0.02 brings it back.

Finish by telling me what you installed, which files you changed, and that I need to start a new session to load the ProfitCtl tools. Then ask which product decision I want to compare.`;

export const nav = [
  { href: "/docs/", label: "Docs" },
  { href: site.repo, label: "GitHub" },
];
