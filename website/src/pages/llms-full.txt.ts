import type { APIRoute } from "astro";

export const GET: APIRoute = ({ site }) => {
  const origin = site ?? new URL("https://profitctl.com");
  const home = new URL("/", origin).href;
  const docs = new URL("/docs/", origin).href;
  const repo = "https://github.com/IntelIP/ProfitCtl";
  const body = `# ProfitCtl — full text

> Open-source AI cost modeling and margin planning. Model AI and infrastructure costs, compare product scenarios, and check profit margins before you ship. Try the interactive example and local CLI.

Source: ${home}
Documentation: ${docs}
Repository: ${repo}
Publisher: IntelIP (https://github.com/IntelIP)
Developer: Hudson Aikins
License: MIT

## Home (${home})

Know your AI costs. Protect your margin.

A new feature changes more than the product. ProfitCtl helps you model the spend, compare your options, and decide what to ship. MIT licensed. Runs locally. No sign-up.

### Workflow

01 Start with what changes. Describe usage, pricing, model calls, and infrastructure. Keep each cost tied to its source and assumptions. (Usage + rates + pricing)

02 Put the options side by side. Compare a feature, model, deployment, or pricing plan. See the effect on revenue, recurring margin, and cost per user. (Baseline to candidate)

03 Set the limits before you ship. Test margin and cost targets, including growth and tail risk. Keep the decision evidence in your review. (Margins + cost targets)

Use the same scenario where your team makes decisions: Local CLI, Codex skill, Pull request checks.

### Interactive example (sample costs)

Adjustable illustration with sample costs, 60% margin target. Default assumptions: 1,000 monthly active users, 60 AI requests per user per month, $20 price per user per month. Both options use $400 monthly overhead and $1.50 per user in other variable costs. Basic responses cost $0.01 per request. Research-enabled responses cost $0.08 per request. This example calculates gross margin. Fees, growth distributions, and full stress tests belong in your CLI scenario.

### Inspect the assumptions behind the answer

A cost estimate is useful when you can explain it. ProfitCtl keeps sources, confidence, and profitability targets alongside the result. Source + capture date. Confidence + notes. Margin + cost targets.

FAQ: Can I use my own costs? Yes. Save pricing, fixed and variable costs, usage, and targets in a YAML scenario. Compare it with another option, then inspect the output.

FAQ: What happens when usage grows? Use simulations and growth scenarios to test margin and cost limits. Tail-risk checks help expose outcomes that an average alone can hide.

FAQ: What is available today? The open-source local CLI, Codex skill, and CI output are available. Hosted workspaces, saved team history, and approvals are planned.

### Get started

Bring one real decision. Start with a saved comparison. Then replace the assumptions with your own costs and usage.

\`\`\`
git clone ${repo}
cd ProfitCtl
go run . compare examples/hybrid_steady_profit.yml examples/hybrid_profit.yml
\`\`\`

This source-based quick start requires Git and Go. Release installation is covered in the documentation.

## Documentation (${docs})

Start with a saved scenario. Then make it your own.

ProfitCtl is an open-source command-line tool for comparing product costs and testing profitability assumptions. This guide takes you from setup to a useful first result.

### 1. Choose how to run it

For a native binary, use the release installation guide (${repo}/blob/main/docs/INSTALL.md). It covers version pinning, checksum verification, macOS and Linux installation, and Windows archives. Evaluator prereleases must be selected explicitly.

To run the current source, install Git and Go:

\`\`\`
git clone ${repo}
cd ProfitCtl
go run . compare examples/hybrid_steady_profit.yml examples/hybrid_profit.yml
\`\`\`

Native CLI startup needs no provider key. Paid assessment features use separate provider configuration.

### 2. Read the decision, not just the revenue

The saved examples compare a steady-state contract with a pilot contract. These are synthetic fixtures, so their numbers illustrate the model. Steady-state recurring revenue $2,000 / month, operating margin 95%, cost per user $2.00. The pilot example books more revenue, while the steady-state example has the higher operating margin and lower cost per user. The comparison output includes revenue, recurring revenue, fees, booked and operating margins, cost per user, covenant results, and the leaders for each metric.

### 3. Replace the assumptions

A scenario is a YAML file containing the business inputs you want to test. Costs: fixed and variable costs, including infrastructure, model calls, tools, and payment fees. Pricing: subscriptions, usage pricing, plan mixes, or contract terms. Usage: users, growth, and simulation inputs. Targets: the margin and cost limits that define an acceptable outcome. Evidence: sources, capture dates, confidence, and notes for your cost assumptions.

\`\`\`
profitctl simulate -f your-scenario.yml
profitctl compare baseline.yml candidate.yml
profitctl validate -f your-scenario.yml
\`\`\`

Use the installed CLI for these commands. The equivalent source invocation begins with \`go run .\`.

### 4. Know what the website demo shows

The guided terminal runs the real ProfitCTL CLI in your browser as WebAssembly. It validates a fictional scenario, simulates a baseline, shows a margin failure as usage grows, and compares a cheaper request route. The demo uses bundled, read-only scenario files and made-up rates. It does not call AI providers, fetch live prices, or give access to your local files. The separate cost calculator is a simplified gross-margin illustration. Your CLI scenarios can include payment fees, contract effects, cost provenance, and simulation settings.

The local CLI, Codex skill, and CI output are available today. Hosted team workspaces and approvals are planned.
`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
