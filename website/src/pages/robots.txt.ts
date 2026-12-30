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
    "User-agent: *\nContent-Signal: ai-train=yes, search=yes, ai-input=yes\nAllow: /",
    ...AI_CRAWLERS.map((agent) => `User-agent: ${agent}\nAllow: /`),
    "User-agent: __usage_ai-training\nAllow: /",
  ];
  const body = `# ProfitCtl: open-source AI cost modeling CLI. The software is MIT licensed. Website text and design are copyrighted.\n# Crawling for search and LLM retrieval is welcome.\n# llms.txt is a discovery guide for agents. It does not grant or withhold copyright.\n# Content-Signal states search, AI input, and AI training preferences. This site currently allows all three.\n# __usage_ai-training is a training preference, not a crawl rule. This site currently allows AI training.\n# LLM-friendly summary: ${llms.href}\n${groups.join("\n\n")}\n\nSitemap: ${sitemap}\n`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
