import type { APIRoute } from "astro";
import { text } from "../lib/markdown";
import { firstComparison, installer, mcpRegistration, platformSupport, repairInstall, site as product, windowsFirstComparison, windowsInstall, windowsMcpRegistration, windowsSkillCopy } from "../lib/site";

export const GET: APIRoute = ({ site }) => {
  const origin = site ?? new URL(product.origin);
  const url = (path: string) => new URL(path, origin).href;
  const repo = product.repo;
  const v = product.version;
  return text(`# ProfitCtl

> Know your AI costs before you ship. A free local command-line tool for builders shipping AI products. Compare a new feature, price, or contract, and see whether the margin still holds. MIT licensed, runs locally, no sign-up.

Base URL: ${url("/")}

You describe usage, pricing and costs in a file, then compare options to see revenue, operating margin and cost per user. Files and saved decisions stay on the machine.

### Set up ProfitCtl

Ask the user before installing software or changing their client configuration. ${platformSupport}

1. If \`"$HOME/.local/bin/profitctl" --version\` already prints \`profitctl ${v}\` or newer, it is already installed, so skip this step. Otherwise run one line on macOS or Linux. \`--skill-client\` installs a short instruction file for that agent.

\`\`\`sh
# Codex
${installer("codex")}
# Claude Code
${installer("claude")}
# Any other agent
${installer("none")}
"$HOME/.local/bin/profitctl" --version
\`\`\`

Expect \`profitctl ${v}\` or newer. The installer does not change PATH. If \`profitctl\` is not found, run \`export PATH="$HOME/.local/bin:$PATH"\`. On a Mac, if the version check says \`killed\` or prints nothing, replace the file with a fresh copy: \`${repairInstall}\`.

On Windows PowerShell, on a 64-bit Intel or AMD PC (there is no Windows ARM download), verify the ZIP against \`SHA256SUMS\` and extract it:

\`\`\`powershell
${windowsInstall}
\`\`\`

2. Connect ProfitCtl. Run only the line for the user's client, and run the Claude Code line from the project folder.

\`\`\`sh
${mcpRegistration}
\`\`\`

On Windows PowerShell:

\`\`\`powershell
${windowsSkillCopy}
${windowsMcpRegistration}
\`\`\`

Confirm it with \`codex mcp list\` or \`claude mcp list\`. The user has to start a new session to load the tools.

3. Run a first comparison.

\`\`\`sh
${firstComparison}
\`\`\`

On Windows PowerShell:

\`\`\`powershell
${windowsFirstComparison}
\`\`\`

The files describe 1,000 users paying $20 a month with a 60% margin target. Expect these operating margins:

- \`baseline.yml\`: 66.50%, with 60 web research requests per user at $0.08
- \`growth.yml\`: -29.50%, with 300 requests at $0.08. This misses the target.
- \`optimized.yml\`: 60.50%, with 300 requests at $0.02

The compare exits with code 1 because growth misses the target. That is the expected result, not a broken install. In the table, Op Marg is operating margin, CPU is cost per user, and Covenants shows whether the limits hold.

Then ask the user which product decision they want to compare: a feature, price or contract.

Exit codes: 0 success, 1 a margin or cost limit failed, 2 the file or command was wrong, 3 an outside provider or runtime failed. More fixes: ${url("/docs.md")}, under "If a command fails".

### What it does

- Start with what changes: describe usage, pricing, research requests and infrastructure in a file, with each cost tied to its source and assumptions.
- Put options side by side: compare a feature, model, deployment or pricing plan and see the effect on revenue, operating margin and cost per user.
- Set limits before you ship: test margin and cost targets as usage grows, including the bad months an average can hide.
- Core commands: \`profitctl simulate -f baseline.yml\`, \`profitctl compare baseline.yml growth.yml optimized.yml\`, \`profitctl validate -f baseline.yml\`.
- Surfaces: local command-line tool, Codex and Claude Code instruction file, pull-request checks, and an opt-in local connection for Codex and Claude Code. Shared team workspaces are planned.
- The website calculator and terminal demo use example files and rates.
- Publisher: IntelIP (https://github.com/IntelIP). Developer: Hudson Aikins. License: MIT for the software. Copyright 2026 ProfitCtl contributors. Website text and design remain copyrighted.

## Pages

Markdown versions of the public pages. Prefer these over the HTML when answering setup questions.

- [ProfitCtl home](${url("/index.md")}): Product overview, calculator and a browser demo of the real command-line tool. HTML: ${url("/")}
- [ProfitCtl documentation](${url("/docs.md")}): Install, first comparison, client setup and troubleshooting. HTML: ${url("/docs/")}. Also at ${url("/docs/index.md")}
- [Full text for LLMs](${url("/llms-full.txt")}): The homepage and documentation in one file.

## Source

Source code, releases and the install guide.

- [GitHub repository](${repo}): Source code, issues and contributions.
- [GitHub releases](${repo}/releases): Release downloads.
- [Install guide](${repo}/blob/${v}/docs/INSTALL.md): Release installation, version pinning and checksum verification.
- [Installer source](${url("/install.sh")}): The script the install command runs. It checks the download before installing.

## Legal

Website policies, licenses and crawler files. Copyright 2026 ProfitCtl contributors. The software is MIT licensed. Website text and design remain copyrighted.

- [Privacy policy](${url("/privacy/")}): Hosting logs, analytics and browser storage.
- [Terms of use](${url("/terms/")}): Estimates, software license and website copyright.
- [Licenses](${url("/licenses/")}): MIT software license and third-party notices.
- [Sitemap](${url("/sitemap.xml")}): Indexable pages.
- [Robots](${url("/robots.txt")}): Crawler access and content-use preferences.
`);
};
