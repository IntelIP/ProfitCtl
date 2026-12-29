import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";

const output = new URL("../dist/", import.meta.url);
const [html, robots, sitemap, llms, llmsFull, homeMd, docsMd] = await Promise.all(
  ["index.html", "robots.txt", "sitemap.xml", "llms.txt", "llms-full.txt", "index.md", "docs.md"].map((file) =>
    readFile(new URL(file, output), "utf8"),
  ),
);
const origin = process.env.PUBLIC_SITE_ORIGIN || "https://profitctl.com";
const canonical = new URL("./", origin).href;
assert.ok(html.includes(`rel="canonical" href="${canonical}"`));
assert.ok(html.includes(`property="og:url" content="${canonical}"`));
assert.ok(html.includes('name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"'));
assert.ok(html.includes(`rel="describedby" type="text/plain" href="${new URL("llms.txt", origin).href}"`), "Missing llms.txt discovery link");
assert.ok(html.includes(`href="${new URL("llms-full.txt", origin).href}"`), "Missing llms-full.txt discovery link");
assert.ok(html.includes(`type="text/markdown" href="${new URL("index.md", origin).href}"`), "Missing homepage Markdown link");
assert.ok(robots.includes("User-agent: *\nContent-Signal: ai-train=yes, search=yes, ai-input=yes\nAllow: /"), "robots.txt must state Content-Signal preferences");
for (const agent of ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended", "CCBot", "OAI-SearchBot"]) {
  assert.ok(robots.includes(`User-agent: ${agent}\nAllow: /`), `robots.txt must allow ${agent}`);
}
assert.ok(robots.includes(new URL("llms.txt", origin).href), "robots.txt must reference llms.txt");
assert.ok(sitemap.includes("<lastmod>"), "sitemap must include lastmod");
assert.ok(llms.startsWith("# ProfitCtl"), "llms.txt must start with H1");
assert.ok(llms.includes("Know your AI costs before you ship"), "llms.txt summary missing");
assert.ok(llms.includes("Copyright 2026 ProfitCtl contributors"), "llms.txt must date the copyright notice");
assert.ok(homeMd.includes("Copyright 2026 ProfitCtl contributors") && docsMd.includes("Copyright 2026 ProfitCtl contributors"), "Markdown pages must include the dated copyright notice");
assert.ok(llms.includes("already installed") && html.includes("already installed"), "Setup instructions must check for an existing install");
assert.ok(llms.includes(`Base URL: ${new URL("/", origin).href}`), "llms.txt must set Base URL");
assert.ok(llms.includes("A free local command-line tool for builders shipping AI products"), "llms.txt must name the free local command-line tool");
assert.ok(!llms.includes("YAML scenario") && !llms.includes("stdio MCP"), "llms.txt must describe the product in plain language");
assert.ok(html.includes("Know your AI costs before you ship"), "Homepage headline missing");
for (const step of ["### Set up ProfitCtl", "curl -fsSL https://profitctl.com/install.sh | bash", "--skill-client codex", "--skill-client claude", "codex mcp add profitctl", "claude mcp add", "profitctl compare baseline.yml growth.yml optimized.yml", "66.50%", "-29.50%", "60.50%"]) {
  assert.ok(llms.includes(step), `llms.txt setup is missing: ${step}`);
}
assert.ok(!/^## Set up ProfitCtl$/m.test(llms), "llms.txt H2 sections must be file lists, so setup stays in the preamble");
for (const heading of ["## Pages", "## Source", "## Legal"]) {
  assert.ok(llms.includes(heading), `llms.txt must include the ${heading} file list`);
}
for (const block of llms.split(/^## /m).slice(1)) {
  const lines = block.split("\n").slice(1).map((line) => line.trim()).filter(Boolean);
  const files = lines.filter((line) => line.startsWith("- ["));
  assert.ok(files.length > 0, `llms.txt H2 section must contain a file list: ${block.split("\n")[0]}`);
  assert.ok(lines.every((line) => line.startsWith("- [") || !line.startsWith("- ") && !line.startsWith("```") && !/^\d+\./.test(line)), `llms.txt H2 section must stay a file list: ${block.split("\n")[0]}`);
}
assert.ok(llms.includes(new URL("/index.md", origin).href) && llms.includes(new URL("/docs.md", origin).href), "llms.txt must link the Markdown pages");
assert.ok(llms.includes(new URL("/docs/", origin).href), "llms.txt must link docs");
assert.ok(llms.includes("https://github.com/IntelIP/ProfitCtl"), "llms.txt must link GitHub repo");
assert.ok(llms.includes(new URL("/llms-full.txt", origin).href), "llms.txt must link llms-full.txt");
assert.ok(homeMd.startsWith("# ProfitCtl") && docsMd.startsWith("# ProfitCtl documentation"));
assert.ok(llmsFull.includes(homeMd) && llmsFull.includes(docsMd), "llms-full.txt must include both pages");
assert.ok(html.includes("Set up ProfitCtl with your agent") && html.includes("Copies a setup prompt for your AI coding tool"), "Missing the agent setup button");
assert.ok(html.includes(`Set up ProfitCtl v0.1.5 on my machine by following ${new URL("llms.txt", origin).href}.`), "Missing the agent setup prompt");
assert.ok(robots.includes(`Sitemap: ${new URL("sitemap.xml", origin)}`));
assert.ok(sitemap.includes(`<loc>${canonical}</loc>`));
// Every sitemap entry must be a page that is actually built, so parked pages cannot linger as dead links.
for (const [, listed] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
  const path = new URL(listed).pathname;
  await readFile(new URL(path.slice(1) + "index.html", output), "utf8").catch(() => assert.fail(`Sitemap lists a page that is not built: ${path}`));
}
const graphOf = (page) => {
  const data = JSON.parse(page.match(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/s)[1]);
  assert.ok(Array.isArray(data["@graph"]), "JSON-LD must be a linked @graph");
  return data["@graph"];
};
const homeGraph = graphOf(html);
const schema = homeGraph.find((node) => node["@type"] === "SoftwareApplication");
assert.equal(schema?.url, canonical);
const siteSchema = homeGraph.find((node) => node["@type"] === "WebSite");
assert.equal(siteSchema?.name, "ProfitCtl");
assert.deepEqual(siteSchema?.alternateName, ["ProfitCTL", "profitctl.com"], "WebSite schema must offer the previous brand spelling and domain as alternate names");
assert.ok(Array.isArray(schema.sameAs) && schema.sameAs.includes("https://github.com/IntelIP/ProfitCtl"), "SoftwareApplication sameAs must include GitHub repo");
assert.equal(schema.codeRepository, "https://github.com/IntelIP/ProfitCtl");
const faqSchema = homeGraph.find((node) => node["@type"] === "FAQPage");
assert.ok(faqSchema?.mainEntity?.length >= 3, "Homepage must expose FAQPage schema");
for (const question of faqSchema.mainEntity) {
  assert.ok(html.includes(question.name), `FAQ question missing from the page: ${question.name}`);
  assert.ok(html.includes(question.acceptedAnswer.text), `FAQ answer missing from the page: ${question.name}`);
}
assert.equal(siteSchema?.url, canonical);
assert.equal(schema.copyrightNotice, "© 2026 ProfitCtl contributors");
assert.equal(siteSchema?.copyrightNotice, "© 2026 ProfitCtl contributors");

const routes = ["/", "/docs/", "/privacy/", "/terms/", "/licenses/"];
const pages = new Map();
for (const route of routes) {
  const page = await readFile(new URL(route.slice(1) + "index.html", output), "utf8");
  const url = new URL(route, origin).href;
  pages.set(route, page);
  assert.ok(!page.includes("profitctl.intelip.co"), `Retired domain in page: ${route}`);
  assert.ok(page.includes(`rel="canonical" href="${url}"`), `Missing canonical: ${route}`);
  assert.ok(page.includes(`rel="sitemap" type="application/xml" href="${new URL("/sitemap.xml", origin).href}"`), `Missing sitemap link: ${route}`);
  assert.ok(page.includes(`property="og:url" content="${url}"`), `Missing social URL: ${route}`);
  const social = route === "/" ? "/images/profitctl-social-calculator.jpg" : `/images/profitctl-social-${route.slice(1, -1)}.jpg`;
  assert.ok(page.includes(`property="og:image" content="${new URL(social, origin).href}"`), `Missing page social image: ${route}`);
  assert.ok(page.includes('property="og:image:secure_url"'), `Missing og:image:secure_url: ${route}`);
  assert.ok(page.includes('name="twitter:card" content="summary_large_image"'));
  assert.ok(page.includes(`name="twitter:url" content="${url}"`), `Missing twitter:url: ${route}`);
  assert.equal([...page.matchAll(/<h1\b/g)].length, 1, `Expected one primary heading: ${route}`);
  assert.ok(page.match(/<title>([^<]+)<\/title>/)?.[1].length > 20);
  assert.ok(page.match(/name="description" content="([^"]+)"/)?.[1].length > 80);
  assert.ok(sitemap.includes(`<loc>${url}</loc>`), `Missing sitemap entry: ${route}`);
  const graph = graphOf(page);
  const data = graph.find((node) => node["@type"] === (route === "/" ? "SoftwareApplication" : route === "/docs/" ? "TechArticle" : "WebPage"));
  assert.equal(data.url, url);
  assert.equal(graph.find((node) => node["@type"] === "Person")?.name, "Hudson Aikins");
  assert.equal(graph.find((node) => node["@type"] === "Organization" && node.name === "IntelIP")?.name, "IntelIP");
  assert.equal(data.copyrightYear, 2026);
  assert.equal(data.copyrightNotice, "© 2026 ProfitCtl contributors");
  assert.equal(data.mainEntityOfPage, url, `mainEntityOfPage must match canonical: ${route}`);
  if (route === "/docs/" || route === "/privacy/" || route === "/terms/" || route === "/licenses/") {
    const crumbs = graph.find((node) => node["@type"] === "BreadcrumbList");
    assert.equal(crumbs?.itemListElement?.length, 2, `${route} must expose a two-step breadcrumb`);
    assert.ok(page.includes('aria-label="Breadcrumb"'), `${route} breadcrumb markup must match a visible trail`);
  }
  assert.ok(page.includes('name="author" content="IntelIP and Hudson Aikins"'));
  assert.match(page, /Developed by <a[^>]*href="https:\/\/github.com\/IntelIP">IntelIP<\/a> and Hudson Aikins\./);
  assert.ok(page.includes("© 2026 ProfitCtl contributors.") && page.includes("Website text and design are copyrighted.") && page.includes("/blob/main/LICENSE\">MIT License</a>"), `Missing copyright or license: ${route}`);
  for (const legal of ["/privacy/", "/terms/", "/licenses/"]) assert.ok(page.includes(`href="${legal}"`), `Missing ${legal} link: ${route}`);
  assert.ok(page.includes('rel="icon" type="image/png" sizes="96x96" href="/favicon-96.png"'), `Missing crawlable favicon: ${route}`);
  assert.ok(page.includes('rel="icon" type="image/svg+xml" sizes="any" href="/favicon.svg"'));
  assert.ok(page.includes('rel="shortcut icon" href="/favicon.ico"'));
  assert.ok(page.includes('rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png"'));
  assert.ok(!page.includes("favicon-96.png?") && !page.includes("favicon.svg?") && !page.includes("favicon.ico?") && !page.includes("apple-touch-icon.png?"), `Favicon URL must stay stable: ${route}`);
  assert.ok(page.includes('name="color-scheme" content="light dark"'));
  assert.ok(page.includes('name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)"'));
  assert.ok(page.includes('name="theme-color" content="#060606" media="(prefers-color-scheme: dark)"'));
  assert.ok(!page.includes('class="brand-mark"'), `Old letter badge: ${route}`);
  assert.ok(page.includes('aria-label="ProfitCtl home"><img src="/favicon.svg" width="28" height="28" alt="">ProfitCtl</a>'));
}

for (const [route, page] of pages) {
  for (const match of page.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>/g)) {
    const link = new URL(match[1], new URL(route, origin));
    if (link.origin !== new URL(origin).origin) continue;
    if (/\bdownload(?:[\s=>])/.test(match[0]) || /\.(txt|md)$/.test(link.pathname)) {
      assert.ok((await stat(new URL(link.pathname.slice(1), output))).isFile(), `Missing download: ${match[1]}`);
      continue;
    }
    const target = pages.get(link.pathname);
    assert.ok(target, `Unknown internal destination: ${match[1]}`);
    if (link.hash) assert.ok(target.includes(`id="${decodeURIComponent(link.hash.slice(1))}"`), `Missing linked section: ${match[1]}`);
  }
}
assert.ok(pages.get("/docs/").includes(`type="text/markdown" href="${new URL("docs.md", origin).href}"`), "Missing docs Markdown link");
assert.ok(pages.get("/privacy/").includes("Do Not Track"));
assert.ok(pages.get("/privacy/").includes("<title>ProfitCtl website privacy policy</title>"), "Privacy title must stay in the SERP-safe length band");
assert.ok(pages.get("/terms/").includes("<title>ProfitCtl website terms of use</title>"), "Terms title must stay in the SERP-safe length band");
assert.ok(html.includes("security@intelip.co"), "Homepage footer must show a contact address");
assert.ok((await readFile(new URL("third-party-notices.txt", output), "utf8")).includes("Powered by Paper Shaders"));
const docsHtml = pages.get("/docs/");
const homepageCopy = html.replace(/<script[\s\S]*?<\/script>/g, "");
// Shared figures and commands. Prose is free to change; these must match the CLI, the pinned release and each other.
for (const id of ["calculator", "demo", "use-cases", "surfaces", "faq"]) assert.ok(html.includes(`id="${id}"`), `Homepage section missing: ${id}`);
assert.ok(html.includes("Baseline 66.5%. Growth −29.5%. Lower cost 60.5%."), "Homepage demo must open on the comparison result");
assert.ok(!homepageCopy.includes("gross margin"), "Calculator must use the same operating-margin label as the CLI");
assert.ok(!/paid lookup/i.test(html + docsHtml + llms + homeMd + docsMd), "The example is web research everywhere");
for (const [name, body] of [["Docs", docsHtml], ["llms.txt", llms], ["Homepage Markdown", homeMd], ["Docs Markdown", docsMd]]) assert.ok(body.includes("Installed and tested on macOS and Linux."), `${name} must say which platforms are tested`);
const compare = "profitctl compare baseline.yml growth.yml optimized.yml";
for (const [name, body] of [["Docs", docsHtml], ["Docs Markdown", docsMd], ["llms.txt", llms]]) {
  for (const fact of ["66.50%", "-29.50%", "60.50%", compare, "not a broken install", "curl -fsSL https://profitctl.com/install.sh | bash", "profitctl_v0.1.5_windows_amd64.zip", "Get-FileHash", "Expand-Archive", "SHA256SUMS", "codex mcp add profitctl", "claude mcp add --scope local profitctl", "codex mcp list", "claude mcp list", ".profitctl.tmp", "Op Marg", "no Windows ARM download"]) {
    assert.ok(body.includes(fact), `${name} is missing: ${fact}`);
  }
  assert.ok(!body.includes("<tag>") && !body.includes("&lt;tag&gt;") && !body.includes("decision read ID"), `${name} must not print a placeholder an agent could paste`);
  assert.ok(!body.includes("/ProfitCtl/main/scripts/install.sh"), `${name} must use the short install address`);
}
for (const [name, body] of [["Docs", docsHtml], ["Docs Markdown", docsMd], ["Homepage Markdown", homeMd]]) for (const command of ["npm install -g profitctl", "profitctl skill install"]) assert.ok(body.includes(command), `${name} is missing: ${command}`);
assert.equal(await readFile(new URL("install.sh", output), "utf8"), await readFile(new URL("../../scripts/install.sh", import.meta.url), "utf8"), "/install.sh must be the tested installer");
for (const command of ["& $profitctl compare baseline.yml growth.yml optimized.yml", "& $profitctl validate -f baseline.yml", "codex mcp add profitctl -- $profitctl mcp --decisions --workspace-root $decision_workspace", "$HOME\\.agents\\skills\\profitctl-cost-aware", "profitctl decision list --workspace", "invalid decision ID", "echo $?", "$LASTEXITCODE"]) {
  assert.ok(docsMd.includes(command), `Docs Markdown is missing: ${command}`);
}
assert.equal(await readFile(new URL("docs/index.md", output), "utf8"), docsMd, "/docs/index.md must match /docs.md");
for (const command of ["curl -fsSL https://profitctl.com/install.sh | bash", "npm install -g profitctl && profitctl skill install", "profitctl compare baseline.yml growth.yml --markdown"]) assert.ok(homeMd.includes(command), `Homepage is missing: ${command}`);
const surfaceCommands = [...homeMd.split("## Runs where you already build")[1].split("## Questions")[0].matchAll(/```sh\n([\s\S]*?)\n```/g)].map((match) => match[1]);
assert.equal(surfaceCommands.length, 3, "Homepage must show three tabs with a command each");
assert.ok(surfaceCommands.every((command) => !command.includes("\n")), "Each homepage tab shows one command; longer steps belong in the docs");
assert.ok(docsHtml.includes("$HOME/profitctl-workspace"), "Docs must use the shared workspace");
assert.ok(pages.get("/terms/").includes("does not relicense the website"), "Terms must separate the software license from website copyright");
assert.equal(schema.copyrightYear, 2026, "SoftwareApplication schema must name the copyright year");
assert.equal(siteSchema?.copyrightYear, 2026, "WebSite schema must name the copyright year");
assert.ok(robots.includes("llms.txt is a discovery guide"), "robots.txt must not treat llms.txt as copyright control");
assert.ok(robots.includes("User-agent: __usage_ai-training\nAllow: /"), "robots.txt must state the shared AI training preference");
const headersFile = await readFile(new URL("_headers", output), "utf8");
assert.ok(headersFile.includes("X-Content-Type-Options: nosniff"), "Missing nosniff header");
assert.ok(headersFile.includes(`Link: <${canonical}>; rel="canonical"`), "Missing homepage Markdown canonical");
assert.ok(headersFile.includes(`Link: <${new URL("/docs/", origin).href}>; rel="canonical"`), "Missing docs Markdown canonical");
assert.ok(headersFile.includes("/docs/index.md"), "Missing /docs/index.md header rule");
assert.ok(headersFile.includes('rel="describedby"'), "Missing llms.txt Link header");
assert.ok(headersFile.includes('type="text/markdown"'), "Missing Markdown alternate Link header");
assert.ok(headersFile.includes('rel="sitemap"'), "Missing sitemap Link header");
assert.ok(headersFile.includes("Vary: Accept"), "HTML pages must vary on Accept for Markdown negotiation");
assert.ok(headersFile.includes("Content-Signal: ai-train=yes, search=yes, ai-input=yes"), "Missing Content-Signal response header");
assert.ok(headersFile.includes("Content-Usage: train-ai=y, search=y, ai-use=y"), "Missing Content-Usage response header");
assert.ok(headersFile.includes('No-Vary-Search: key-order, params=("utm_source" "utm_medium" "utm_campaign" "utm_content" "utm_term")'), "Missing No-Vary-Search for campaign URLs");
for (const image of ["profitctl-social-calculator.jpg", "profitctl-social-docs.jpg", "profitctl-social-privacy.jpg", "profitctl-social-terms.jpg", "profitctl-social-licenses.jpg"]) {
  assert.ok((await stat(new URL(`images/${image}`, output))).size > 10000, `Missing social image: ${image}`);
}
const redirects = await readFile(new URL("_redirects", output), "utf8");
for (const rule of ["/llms.txt/ /llms.txt 308", "/robots.txt/ /robots.txt 308", "/sitemap.xml/ /sitemap.xml 308", "/index.md/ /index.md 308", "/docs.md/ /docs.md 308", "/docs/index.md/ /docs/index.md 308"]) {
  assert.ok(redirects.includes(rule), `Missing discovery redirect: ${rule}`);
}
for (const [file, size] of [["favicon-96.png", 96], ["icons/profitctl-192.png", 192], ["apple-touch-icon.png", 180]]) {
  const icon = await readFile(new URL(file, output));
  assert.equal(icon.subarray(1, 4).toString(), "PNG", `Invalid icon: ${file}`);
  assert.equal(icon.readUInt32BE(16), size, `Wrong icon width: ${file}`);
  assert.equal(icon.readUInt32BE(20), size, `Wrong icon height: ${file}`);
}
const legacyIcon = await readFile(new URL("favicon.ico", output));
assert.equal(legacyIcon.readUInt16LE(2), 1);
assert.equal(legacyIcon.readUInt16LE(4), 4);
assert.ok((await readFile(new URL("favicon.svg", output), "utf8")).includes('viewBox="0 0 64 64"'));
assert.ok(schema.image.includes(new URL("/icons/profitctl-192.png", origin).href));
const missing = await readFile(new URL("404.html", output), "utf8");
assert.ok(missing.includes('name="robots" content="noindex, follow"'), "404 page must be noindex");
assert.ok(!missing.includes('rel="canonical"'), "404 page must not declare a canonical URL");
assert.ok(!missing.includes('property="og:url"'), "404 page must not declare an Open Graph URL");
assert.ok(missing.includes("This page does not exist."), "404 page must say the page does not exist");
assert.ok(missing.includes('href="/docs/#install"') && missing.includes("Install from the docs"), "404 page must send builders to the install docs");
assert.ok(!sitemap.includes("/404"), "Sitemap must not list the 404 page");
console.log(`Checked metadata, brand icons, structured data, sitemap and internal links on ${routes.length} pages.`);
