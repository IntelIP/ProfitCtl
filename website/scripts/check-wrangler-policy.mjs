import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8");
const { config, error } = ts.parseConfigFileTextToJson("wrangler.jsonc", source);
if (error) throw new Error(ts.flattenDiagnosticMessageText(error.messageText, "\n"));

assert.equal(config.workers_dev, false, "workers_dev must be false");
assert.deepEqual(config.assets?.run_worker_first, ["/health", "/", "/docs", "/docs/", "/404", "/404/", "/404.html"], "Worker must run first on HTML pages so Accept: text/markdown can return Markdown");
assert.equal(typeof config.preview_urls, "boolean", "preview_urls must be explicitly set");
assert.equal(config.observability?.enabled, true, "observability must be enabled");
assert.match(config.compatibility_date, /^\d{4}-\d{2}-\d{2}$/, "expected a literal YYYY-MM-DD");

function isProductionRoute(route) {
  const pattern = typeof route === "string" ? route : route?.pattern;
  return typeof pattern === "string" && pattern.trim() !== "" && route.enabled !== false;
}

const routes = config.routes ?? [config.route];
assert.ok(Array.isArray(routes) && routes.some(isProductionRoute), "expected a production route");

function checkKeys(value) {
  if (value === null || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value)) {
    assert.doesNotMatch(key, /token|secret|password|api[_-]?key/i, "secret-like configuration key");
    checkKeys(child);
  }
}

checkKeys(config);
console.log("Wrangler production policy passed.");
