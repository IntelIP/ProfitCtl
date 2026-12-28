import { firstComparison, firstComparisonMarkdown, mcpRegistration, site } from "./site";

const blob = (path: string) => `${site.repo}/blob/${site.version}/${path}`;

/** Figures are `profitctl compare` output on the linked scenarios at the pinned release. */
export const useCases = [
  {
    topic: "AI feature",
    question: "Can we afford web research on every answer once usage grows?",
    from: "66.5%",
    to: "−29.5%",
    measure: "operating margin when requests rise from 60 to 300 per user",
    result: "Growth fails the 60% margin target.",
    href: blob("examples/website_demo/growth.yml"),
  },
  {
    topic: "Pricing model",
    question: "Should we sell tiered plans or a mix of plans?",
    from: "75.3%",
    to: "27.8%",
    measure: "operating margin moving from tiered pricing to a plan mix",
    result: "Selling a mix of plans keeps less of each revenue dollar than selling only tiered plans.",
    href: blob("benchmark_scenarios/reports/open_core_tiered_vs_mix.md"),
  },
  {
    topic: "Pilot contract",
    question: "Is this pilot worth signing if the up-front payment is large?",
    from: "95.0%",
    to: "91.5%",
    measure: "operating margin from a steady contract to a pilot contract",
    result: "The pilot raises total revenue and lowers operating margin.",
    href: blob("benchmark_scenarios/reports/hybrid_steady_vs_pilot.md"),
  },
  {
    topic: "Hosting",
    question: "Which hosting setup keeps the most margin for our AI app?",
    from: "90.3%",
    to: "91.7%",
    measure: "operating margin for two hosting setups",
    result: "Cloudflare keeps a little more margin than Vercel in this example.",
    href: `${site.repo}/tree/${site.version}/skills/profitctl-cost-aware/references/templates`,
  },
];

export const evidence = [
  { item: "Web research request", rate: "$0.08", source: "Provider price page", captured: "2026-12-01", confidence: "High" },
  { item: "Requests per user", rate: "60 a month", source: "Beta usage logs", captured: "2026-11-28", confidence: "Medium" },
  { item: "Infrastructure", rate: "$400 a month", source: "Planning estimate", captured: "2026-11-15", confidence: "Low" },
];

export const surfaces = [
  {
    id: "cli",
    label: "Terminal",
    title: "Run it on your machine",
    detail: "Compare three example files. No account or API key. Growth misses the 60% target, so the command exits with code 1.",
    command: firstComparison,
  },
  {
    id: "agent",
    label: "Agents",
    title: "Let your coding agent check costs",
    detail: "Connect Codex or Claude Code, then ask it to compare a feature, price or contract. Decisions are saved on your machine.",
    command: mcpRegistration,
  },
  {
    id: "ci",
    label: "Pull requests",
    title: "Fail a pull request that misses the target",
    detail: "The same command exits with code 1 when an option breaks its limit, so the check fails. It prints a Markdown table for the review.",
    command: firstComparisonMarkdown,
  },
];

export const faqs = [
  {
    q: "What does ProfitCtl do?",
    a: "ProfitCtl shows whether a product change still leaves enough margin. You describe usage, price, and costs, compare the options, and see revenue, margin, and cost per user. It is a free command-line tool that runs on your machine.",
  },
  {
    q: "How much does ProfitCtl cost?",
    a: "The local tool is free to use. It is MIT licensed, so you can use, copy and change it. One optional command drafts starter costs by calling an AI provider, and that provider bills you as usual.",
  },
  {
    q: "Can I use my own costs?",
    a: "Yes. Save your pricing, costs, usage, and margin target in a file, then compare it with another option.",
  },
  {
    q: "Does my data leave my machine?",
    a: "Your files and saved decisions stay in a folder on your machine. The core commands and the Codex and Claude Code connection need no account or API key.",
  },
  {
    q: "What happens when usage grows?",
    a: "ProfitCtl checks margin and cost limits as usage changes, including the bad months that an average can hide.",
  },
  {
    q: "Does ProfitCtl fetch live prices?",
    a: "Comparisons use the rates you save with the product. Each rate can carry its source, capture date, and how much to trust it. ProfitCtl can also draft a starter set of costs from provider prices.",
  },
  {
    q: "What is available today?",
    a: "The local command-line tool, the instruction file for Codex and Claude Code, the local agent connection, and pull-request checks are available. Shared team folders are planned.",
  },
];
