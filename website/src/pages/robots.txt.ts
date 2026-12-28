import type { APIRoute } from "astro";

const AI_CRAWLERS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "ClaudeBot",
  "Claude-User",
  "anthropic-ai",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
  "Meta-ExternalAgent",
  "cohere-ai",
  "ExaBot",
  "YouBot",
];

export const GET: APIRoute = ({ site }) => {
  const sitemap = new URL("sitemap.xml", site);
  const llms = new URL("llms.txt", site);
  const groups = [
    "User-agent: *\nAllow: /",
    ...AI_CRAWLERS.map((agent) => `User-agent: ${agent}\nAllow: /`),
  ];
  const body = `# ProfitCtl — open-source AI cost modeling CLI. Content is MIT licensed; crawling for search and LLM retrieval is welcome.\n# LLM-friendly summary: ${llms.href}\n${groups.join("\n\n")}\n\nSitemap: ${sitemap}\n`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
