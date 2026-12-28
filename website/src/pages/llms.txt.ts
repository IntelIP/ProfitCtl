import type { APIRoute } from "astro";

export const GET: APIRoute = ({ site }) => {
  const origin = site ?? new URL("https://profitctl.com");
  const repo = "https://github.com/IntelIP/ProfitCtl";
  const body = `# ProfitCtl

> Open-source AI cost modeling and margin planning CLI. Model AI and infrastructure costs, compare product scenarios, and check profit margins before you ship. MIT licensed, runs locally, no sign-up.

ProfitCtl is a local command-line tool for teams building AI products. You describe usage, pricing, model calls, and infrastructure in a YAML scenario, then compare a baseline against a candidate to see revenue, recurring margin, and cost per user. Sources, capture dates, confidence, and profitability targets stay alongside the result so the decision can be defended in review.

## Key pages

- [ProfitCtl home](${new URL("/", origin).href}): Product overview, interactive browser terminal demo running the real CLI as WebAssembly, and a simplified cost calculator with sample costs.
- [ProfitCtl documentation](${new URL("/docs/", origin).href}): Install, run a saved cost comparison, read margin results, and build your own scenario.
- [Full text for LLMs](${new URL("/llms-full.txt", origin).href}): Complete plain-text version of the site content for LLM retrieval.

## What it does

- Start with what changes: describe usage, pricing, model calls, and infrastructure in a YAML scenario, with each cost tied to its source and assumptions.
- Put options side by side: compare a feature, model, deployment, or pricing plan and see the effect on revenue, recurring margin, and cost per user (baseline vs candidate).
- Set limits before you ship: test margin and cost targets, including growth simulations and tail risk, and keep the decision evidence in your review.
- Core commands: \`profitctl simulate -f scenario.yml\`, \`profitctl compare baseline.yml candidate.yml\`, \`profitctl validate -f scenario.yml\`.
- Surfaces: local CLI, Codex and Claude Code skill, pull request / CI checks, and an opt-in stdio MCP interface. Hosted team workspaces and approvals are planned.

## Get started

- Requires Git and Go for the source quick start: \`git clone ${repo}\`, \`cd ProfitCtl\`, \`go run . compare examples/hybrid_steady_profit.yml examples/hybrid_profit.yml\`.
- Signed release binary and installer: see the install guide linked from the docs page. Release downloads are on GitHub Releases.
- The website terminal demo uses fictional scenarios and made-up rates. It does not call AI providers or fetch live prices.

## Links

- [GitHub repository](${repo}): Source code, issues, and contributions.
- [GitHub releases](${repo}/releases): Release downloads.
- [Install guide](${repo}/blob/main/docs/INSTALL.md): Release installation, version pinning, and checksum verification.
- Publisher: IntelIP (https://github.com/IntelIP). Developer: Hudson Aikins. License: MIT.

## Optional

- [Sitemap](${new URL("/sitemap.xml", origin).href})
- [Robots](${new URL("/robots.txt", origin).href})
`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
