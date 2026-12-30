import { decisionList, firstComparison, installCommand, mcpRegistration, npmInstall, pathSetup, pinnedInstall, platformSupport, repairInstall, site, unixValidate, windowsDecisionList, windowsFirstComparison, windowsInstall, windowsMcpRegistration, windowsSkillCopy, windowsValidate } from "./site";

export type Block = { p: string } | { code: string; lang?: string } | { list: string[] } | { link: [string, string] } | { prompt: true } | { windows: Block[] };
export type Section = { id: string; title: string; nav?: string; blocks: Block[] };

const v = site.version;

/** Text uses `code` spans, rendered as <code> in HTML and kept as-is in Markdown. `windows` blocks fold away in HTML. */
export const docs: Section[] = [
  {
    id: "install",
    title: `Install ${v}`,
    blocks: [
      { p: "Copy the setup prompt into Claude Code, Codex, Grok or another coding agent. It installs ProfitCtl, connects it to your agent and runs a first comparison." },
      { prompt: true },
      { p: platformSupport },
      { p: "Or install it yourself with npm on macOS or Linux. It needs Node.js 18 or later:" },
      { code: `${npmInstall}\nprofitctl --version` },
      { p: "`pnpm add -g profitctl` and `bun add -g profitctl` work too. Without Node.js, use the installer on macOS or Linux:" },
      { code: `${installCommand}\n~/.local/bin/profitctl --version` },
      { p: `Expect \`profitctl ${v}\` or newer. The installer verifies the download against the release checksums and puts ProfitCtl in \`~/.local/bin\`. It does not change your PATH, so add that folder:` },
      { code: pathSetup },
      { p: "To keep it, add the export line to your shell profile. On a Mac, that is usually `~/.zshrc`." },
      { windows: [
        { p: "We have not tested these steps yet. Run this in PowerShell on a 64-bit Intel or AMD PC. This release has no Windows ARM download. It downloads the ZIP, stops if the checksum does not match, then extracts it and checks the version. Keep `profitctl.exe` and `profitctl-standards.exe` together." },
        { code: windowsInstall, lang: "powershell" },
      ] },
    ],
  },
  {
    id: "first-decision",
    title: "Run your first comparison",
    blocks: [
      { p: "Three example files describe the same product: 1,000 users paying $20 a month, with a 60% margin target." },
      { list: [
        "`baseline.yml`: 60 web research requests per user at $0.08. Expect a 66.50% margin.",
        "`growth.yml`: 300 requests at $0.08. Expect -29.50%, which misses the target.",
        "`optimized.yml`: 300 requests at $0.02. Expect 60.50%.",
      ] },
      { code: firstComparison },
      { p: "The command exits with code `1` because growth misses the target. That is the expected result, not a broken install." },
      { windows: [{ code: windowsFirstComparison, lang: "powershell" }] },
      { p: "In the table it prints:" },
      { list: [
        "`Op Marg` is operating margin, the share of revenue left after costs.",
        "`CPU` is cost per user.",
        "`Covenants` shows whether your limits hold. `FAIL(1)` means one did not.",
        "`Recurring` is monthly repeating revenue. `Booked` is the margin including one-time payments, such as a setup fee.",
        "`pts` means percentage points.",
      ] },
      { p: "More usage breaks the margin, and a cheaper request brings it back. Edit the usage, price and costs in these files to match your product, then run it again." },
    ],
  },
  {
    id: "clients",
    title: "Connect Codex and Claude Code",
    nav: "Connect your agent",
    blocks: [
      { p: "The setup prompt does this for you. To do it by hand, start with the skill, a short instruction file that tells your agent how to use ProfitCtl. This adds it to both. For only one of them, add `--client codex` or `--client claude`." },
      { code: "profitctl skill install" },
      { p: "Then register ProfitCtl. Run only the line for your client, and run the Claude Code line from your project folder." },
      { code: mcpRegistration },
      { p: "Check it with `codex mcp list` or `claude mcp list`, then start a new session. Ask your agent to compare a feature, price or contract and save the decision." },
      { p: "Decisions are saved in `$HOME/profitctl-workspace`. List them, then read one with `profitctl decision read` and an `id` from the list:" },
      { code: decisionList },
      { windows: [
        { p: "The release ZIP already includes the skill. Copy it into each client, register ProfitCtl, then list saved decisions." },
        { code: windowsSkillCopy, lang: "powershell" },
        { code: windowsMcpRegistration, lang: "powershell" },
        { code: windowsDecisionList, lang: "powershell" },
      ] },
    ],
  },
  {
    id: "local",
    title: "What runs on your machine",
    blocks: [
      { p: "The command-line tool, the agent connection and your saved decisions all stay on your machine. None of them need an account or API key." },
      { p: "One optional command drafts a starter set of costs from provider prices. It calls outside providers with your own keys, at their usual cost." },
    ],
  },
  {
    id: "validate",
    title: "Check a file",
    blocks: [
      { p: "`validate` checks that a file is complete before you compare it. Expect `Configuration is valid: baseline.yml`." },
      { code: unixValidate },
      { windows: [{ code: windowsValidate, lang: "powershell" }] },
      { p: "Every command reports its result as an exit code. Read it with `echo $?`, or `$LASTEXITCODE` in PowerShell, before you run anything else." },
      { list: ["`0`: success", "`1`: a margin or cost limit failed", "`2`: the file or command was incomplete or wrong", "`3`: an outside provider or runtime failed"] },
    ],
  },
  {
    id: "errors",
    title: "If a command fails",
    blocks: [
      { list: [
        "`command not found: profitctl`: your shell cannot see `~/.local/bin`. Run `export PATH=\"$HOME/.local/bin:$PATH\"`. On Windows, use the full path to `profitctl.exe`.",
        "`failed to read config file`: the example files are not in this folder. Run `cd \"$HOME/profitctl-workspace\"` first.",
        "`invalid decision ID`: use an `id` printed by `profitctl decision list`.",
        `\`SHA256 mismatch\`: delete the ZIP and download it again. Do not extract it.`,
        "`killed`, or no output on a Mac: macOS stopped the installed file. Replace it with a fresh copy, and do the same for `profitctl-standards` if it is also killed:",
      ] },
      { code: repairInstall },
    ],
  },
  {
    id: "upgrade",
    title: "Upgrade or reinstall",
    blocks: [
      { p: "With npm, run `npm install -g profitctl@latest`. With the installer, run its command again. Both leave your files untouched. Then run `profitctl skill install` to update the skill. To choose a release with the installer, name its tag:" },
      { code: `${pinnedInstall}\n~/.local/bin/profitctl --version` },
      { windows: [{ p: "Run the Windows install block again, then copy the skill folders again." }] },
    ],
  },
  {
    id: "help",
    title: "Get help",
    blocks: [
      { link: ["Report a bug", `${site.repo}/issues/new?template=bug_report.yml`] },
      { link: ["Request a feature", `${site.repo}/issues/new?template=feature_request.yml`] },
      { link: ["Read the full documentation", `${site.repo}/tree/${v}/docs`] },
      { p: "Report security issues privately to `security@intelip.co`." },
    ],
  },
  {
    id: "roadmap",
    title: "What is planned",
    blocks: [{ p: "The local tool is MIT licensed and available now. Shared team workspaces are planned." }],
  },
];
