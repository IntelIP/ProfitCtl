import { evidence, faqs, surfaces, useCases } from "./content";
import { docs, type Block } from "./docs";
import { installCommand, npmInstall, platformSupport, setupPrompt, site } from "./site";
import { calculateExample, exampleMarginTarget, exampleRequestCost, money, percent } from "../scripts/demo";

const fence = (code: string, lang = "sh") => "```" + lang + "\n" + code + "\n```";

const copyright = "Copyright 2026 ProfitCtl contributors. Website text and design are copyrighted. The software is under the MIT License.";
const example = {
  ...calculateExample({ users: 1000, requests: 60, price: 20 }),
  users: (1000).toLocaleString("en-US"),
  research: 1000 * 60 * exampleRequestCost.candidate,
};

export function homeMarkdown() {
  return [
    `# ProfitCtl: ${site.tagline}`,
    site.summary,
    "MIT licensed. Runs on your machine with no account or API key.",
    "## Can you afford to add web research to every answer?",
    `With ${example.users} users paying $20 a month and 60 requests each, web research costs ${money(example.research)} a month at $0.08 a request. Operating margin, the share of revenue left after costs, goes from ${percent(example.baseline.margin)} to ${percent(example.candidate.margin)}, still above a ${exampleMarginTarget}% target.`,
    `[Try it with your own price](${new URL("/#calculator", site.origin).href}) or [run it on your machine](${new URL("/docs/#first-decision", site.origin).href}).`,
    "## Install",
    "Paste this prompt into a coding agent:",
    fence(setupPrompt, "text"),
    "Or install it yourself with npm, pnpm or Bun:",
    fence(npmInstall),
    "Without Node.js, on macOS or Linux:",
    fence(installCommand),
    platformSupport,
    `For Windows, use the PowerShell steps in ${new URL("/docs.md", site.origin).href}.`,
    "## Decisions builders bring to ProfitCtl",
    useCases.map((u) => `- **${u.topic}:** ${u.question} ${u.from} to ${u.to} ${u.measure}. ${u.result} Source: ${u.href}`).join("\n"),
    "## Watch margin break before your users do",
    "The homepage runs the real command-line tool in the browser. As usage grows, margin falls from 66.5% to -29.5%. A cheaper request brings it back to 60.5%.",
    "## Keep the evidence with the estimate",
    "Each cost line can record its source, capture date and confidence. For example:",
    evidence.map((e) => `- ${e.item}: ${e.rate}, ${e.source}, captured ${e.captured}, ${e.confidence.toLowerCase()} confidence`).join("\n"),
    "## Runs where you already build",
    ...surfaces.flatMap((s) => [`### ${s.title}`, s.detail, fence(s.command)]),
    "## Questions",
    ...faqs.flatMap((f) => [`### ${f.q}`, f.a]),
    copyright,
  ].join("\n\n") + "\n";
}

const blockMarkdown = (block: Block): string[] =>
  "p" in block ? [block.p]
  : "code" in block ? [fence(block.code, block.lang)]
  : "list" in block ? [block.list.map((item) => `- ${item}`).join("\n")]
  : "link" in block ? [`[${block.link[0]}](${block.link[1]})`]
  : "windows" in block ? ["On Windows PowerShell:", ...block.windows.flatMap(blockMarkdown)]
  : ["Prompt for a coding agent:", fence(setupPrompt, "text")];

export function docsMarkdown() {
  return [
    "# ProfitCtl documentation",
    `ProfitCtl is a free local command-line tool. Install ${site.version}, compare versions of your product, and see whether the margin still holds.`,
    ...docs.flatMap((section) => [`## ${section.title}`, ...section.blocks.flatMap(blockMarkdown)]),
    copyright,
  ].join("\n\n") + "\n";
}

export const text = (body: string, type = "text/plain", canonical?: string) =>
  new Response(body, {
    headers: {
      "Content-Type": `${type}; charset=utf-8`,
      ...(canonical ? { Link: `<${canonical}>; rel="canonical"` } : {}),
    },
  });
