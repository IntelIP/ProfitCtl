// Runs the site's analytics module against a stand-in for PostHog. Nothing is sent.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { plugin } from "bun";

let started = [];
let captured = [];
const posthog = { init: (...args) => started.push(args), capture: (event) => captured.push(event) };
plugin({
  name: "posthog-stand-in",
  setup: (build) => build.module("posthog-js/dist/module.slim.no-external", () => ({ exports: { posthog }, loader: "object" })),
});

let visits = 0;
async function visit(hostname, signals = {}) {
  started = [];
  captured = [];
  const listeners = [];
  Object.defineProperty(globalThis, "location", { value: { hostname }, configurable: true });
  Object.defineProperty(globalThis, "navigator", { value: signals, configurable: true });
  globalThis.document = { addEventListener: (_type, listener) => listeners.push(listener) };
  const analytics = await import(`../src/scripts/analytics.ts?visit=${++visits}`);
  analytics.initializeAnalytics();
  analytics.trackAction("calculator_used");
  analytics.trackAction("calculator_used");
  const click = (href, isTrusted = true) => listeners.forEach((listener) => listener({ isTrusted, target: { closest: () => ({ href }) } }));
  click("https://github.com/IntelIP/ProfitCtl/releases/download/v0.1.5/profitctl.zip", false);
  click("https://github.com/IntelIP/ProfitCtl");
  const beforeDownload = captured.length;
  click("https://github.com/IntelIP/ProfitCtl/releases/download/v0.1.5/profitctl.zip");
  await new Promise((resolve) => setTimeout(resolve, 20));
  return { started, captured, listeners, beforeDownload };
}

for (const host of ["localhost", "127.0.0.1", "profitctl.pages.dev", "preview.profitctl.pages.dev", "profitctl.com.example.org"]) {
  const result = await visit(host);
  assert.deepEqual([result.started.length, result.captured.length, result.listeners.length], [0, 0, 0], `No analytics on ${host}`);
}
for (const signal of [{ doNotTrack: "1" }, { globalPrivacyControl: true }]) {
  const result = await visit("profitctl.com", signal);
  assert.deepEqual([result.started.length, result.captured.length, result.listeners.length], [0, 0, 0], "Privacy signals turn analytics off");
}
for (const host of ["profitctl.com", "www.profitctl.com"]) {
  const result = await visit(host);
  assert.equal(result.started.length, 1, `Start once on ${host}`);
  const [token, options] = result.started[0];
  assert.match(token, /^phc_/, "Only a public project token may ship; phx_ keys are secret");
  for (const [name, value] of Object.entries({
    api_host: "https://us.i.posthog.com", cookieless_mode: "always", person_profiles: "never", autocapture: false,
    disable_session_recording: true, disable_external_dependency_loading: true, advanced_disable_flags: true,
  })) assert.equal(options[name], value, `PostHog option ${name}`);
  assert.deepEqual(result.captured, ["calculator_used", "package_download_clicked"], "Each action counts once, and only for real clicks");
}

const policies = ["../public/_headers", "../worker/index.ts"].map((file) =>
  readFileSync(new URL(file, import.meta.url), "utf8").match(/Content-Security-Policy"?: "?(default-src [^"\n]+)/)?.[1]);
assert.ok(policies[0], "The site needs a security policy");
assert.equal(policies[0], policies[1], "The static files and the Worker must send the same security policy");
assert.match(policies[0], /connect-src [^;]*https:\/\/us\.i\.posthog\.com(;| )/, "The security policy must let PostHog receive events");
console.log("Analytics domain, privacy, option, action and security policy checks passed.");
