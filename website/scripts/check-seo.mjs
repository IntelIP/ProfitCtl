import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";

const output = new URL("../dist/", import.meta.url);
const [html, robots, sitemap, llms, llmsFull] = await Promise.all(
  ["index.html", "robots.txt", "sitemap.xml", "llms.txt", "llms-full.txt"].map((file) =>
    readFile(new URL(file, output), "utf8"),
  ),
);
const origin = process.env.PUBLIC_SITE_ORIGIN || "https://profitctl.com";
const canonical = new URL("./", origin).href;
assert.ok(html.includes(`rel="canonical" href="${canonical}"`));
assert.ok(html.includes(`property="og:url" content="${canonical}"`));
assert.ok(html.includes('name="robots" content="index, follow, max-image-preview:large, max-snippet:-1"'));
assert.ok(html.includes(`href="${new URL("llms.txt", origin).href}"`), "Missing llms.txt discovery link");
assert.ok(html.includes(`href="${new URL("llms-full.txt", origin).href}"`), "Missing llms-full.txt discovery link");
assert.ok(robots.includes("User-agent: *\nAllow: /"));
for (const agent of ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended", "CCBot", "OAI-SearchBot"]) {
  assert.ok(robots.includes(`User-agent: ${agent}\nAllow: /`), `robots.txt must allow ${agent}`);
}
assert.ok(robots.includes(`Sitemap: ${new URL("sitemap.xml", origin)}`));
assert.ok(robots.includes(new URL("llms.txt", origin).href), "robots.txt must reference llms.txt");
assert.ok(sitemap.includes(`<loc>${canonical}</loc>`));
assert.ok(sitemap.includes("<lastmod>"), "sitemap must include lastmod");
assert.ok(llms.startsWith("# ProfitCtl"), "llms.txt must start with H1");
assert.ok(llms.includes("Open-source AI cost modeling"), "llms.txt summary missing");
assert.ok(llms.includes(new URL("/docs/", origin).href), "llms.txt must link docs");
assert.ok(llms.includes("https://github.com/IntelIP/ProfitCtl"), "llms.txt must link GitHub repo");
assert.ok(llms.includes(new URL("/llms-full.txt", origin).href), "llms.txt must link llms-full.txt");
assert.ok(llmsFull.includes("Documentation"), "llms-full.txt must include docs content");
assert.ok(llmsFull.includes("profitctl compare"), "llms-full.txt must include core commands");
// Every sitemap entry must be a page that is actually built, so parked pages cannot linger as dead links.
for (const [, listed] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
  const path = new URL(listed).pathname;
  await readFile(new URL(path.slice(1) + "index.html", output), "utf8").catch(() => assert.fail(`Sitemap lists a page that is not built: ${path}`));
}
const schema = JSON.parse(
  html.match(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/s)[1],
);
assert.equal(schema["@type"], "SoftwareApplication");
assert.equal(schema.url, canonical);
const siteSchema = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/sg)]
  .map((match) => JSON.parse(match[1]))
  .find((data) => data["@type"] === "WebSite");
assert.equal(siteSchema?.name, "ProfitCTL");
assert.equal(siteSchema?.url, canonical);
assert.ok(Array.isArray(schema.sameAs) && schema.sameAs.includes("https://github.com/IntelIP/ProfitCtl"), "SoftwareApplication sameAs must include GitHub repo");
assert.equal(schema.codeRepository, "https://github.com/IntelIP/ProfitCtl");
const faqSchema = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/sg)]
  .map((match) => JSON.parse(match[1]))
  .find((data) => data["@type"] === "FAQPage");
assert.ok(faqSchema?.mainEntity?.length >= 3, "Homepage must expose FAQPage schema");

const routes = ["/", "/docs/"];
const pages = new Map();
for (const route of routes) {
  const page = await readFile(new URL(route.slice(1) + "index.html", output), "utf8");
  const url = new URL(route, origin).href;
  pages.set(route, page);
  assert.ok(!page.includes("profitctl.intelip.co"), `Retired domain in page: ${route}`);
  assert.ok(page.includes(`rel="canonical" href="${url}"`), `Missing canonical: ${route}`);
  assert.ok(page.includes(`property="og:url" content="${url}"`), `Missing social URL: ${route}`);
  assert.ok(page.includes(`property="og:image" content="${new URL("/images/profitctl-social-calculator.jpg", origin).href}"`));
  assert.ok(page.includes('property="og:image:secure_url"'), `Missing og:image:secure_url: ${route}`);
  assert.ok(page.includes('name="twitter:card" content="summary_large_image"'));
  assert.ok(page.includes(`name="twitter:url" content="${url}"`), `Missing twitter:url: ${route}`);
  assert.equal([...page.matchAll(/<h1\b/g)].length, 1, `Expected one primary heading: ${route}`);
  assert.ok(page.match(/<title>([^<]+)<\/title>/)?.[1].length > 20);
  assert.ok(page.match(/name="description" content="([^"]+)"/)?.[1].length > 80);
  assert.ok(sitemap.includes(`<loc>${url}</loc>`), `Missing sitemap entry: ${route}`);
  const data = JSON.parse(page.match(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/s)[1]);
  assert.equal(data["@type"], route === "/" ? "SoftwareApplication" : "TechArticle");
  assert.equal(data.url, url);
  assert.equal(data.author.name, "Hudson Aikins");
  assert.equal(data.publisher.name, "IntelIP");
  assert.ok(page.includes('name="author" content="IntelIP and Hudson Aikins"'));
  assert.ok(page.includes('Developed by <a href="https://github.com/IntelIP">IntelIP</a> and Hudson Aikins.'));
  assert.ok(page.includes('>GitHub <span aria-hidden="true">↗</span></a>'));
  assert.ok(page.includes('rel="icon" type="image/png" sizes="96x96" href="/favicon-96.png?v=calculator"'), `Missing crawlable favicon: ${route}`);
  assert.ok(page.includes('rel="icon" type="image/svg+xml" sizes="any" href="/favicon.svg?v=calculator"'));
  assert.ok(page.includes('rel="shortcut icon" href="/favicon.ico?v=calculator"'));
  assert.ok(page.includes('rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=calculator"'));
  assert.ok(page.includes('name="color-scheme" content="light dark"'));
  assert.ok(page.includes('name="theme-color" content="#f5f5ee" media="(prefers-color-scheme: light)"'));
  assert.ok(page.includes('name="theme-color" content="#0a0d13" media="(prefers-color-scheme: dark)"'));
  assert.ok(!page.includes('class="brand-mark"'), `Old letter badge: ${route}`);
  assert.ok(page.includes('aria-label="ProfitCTL home"><img src="/favicon.svg?v=calculator" width="32" height="32" alt="">ProfitCTL</a>'));
}

for (const [route, page] of pages) {
  for (const match of page.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>/g)) {
    const link = new URL(match[1], new URL(route, origin));
    if (link.origin !== new URL(origin).origin) continue;
    if (/\bdownload(?:[\s=>])/.test(match[0])) {
      assert.ok((await stat(new URL(link.pathname.slice(1), output))).isFile(), `Missing download: ${match[1]}`);
      continue;
    }
    const target = pages.get(link.pathname);
    assert.ok(target, `Unknown internal destination: ${match[1]}`);
    if (link.hash) assert.ok(target.includes(`id="${decodeURIComponent(link.hash.slice(1))}"`), `Missing linked section: ${match[1]}`);
  }
}
assert.ok(html.includes('id="demo"') && html.includes("Real CLI"));
assert.ok(html.includes('id="calculator"') && html.includes("Interactive example"));
assert.ok((await stat(new URL("images/profitctl-social-calculator.jpg", output))).size > 10000);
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
console.log(`Checked metadata, brand icons, structured data, sitemap and internal links on ${routes.length} pages.`);
