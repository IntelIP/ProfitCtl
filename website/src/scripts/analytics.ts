import type { PostHog } from "posthog-js/dist/module.slim.no-external";

export type SiteAction =
  | "setup_prompt_copied"
  | "command_copied"
  | "calculator_used"
  | "terminal_demo_started"
  | "terminal_demo_completed"
  | "package_download_clicked";

// A PostHog project token is public: it can only send events. The project is "IntelIP websites", on US hosting.
const projectToken = "phc_VjRMVYsmds8gSlSS37kWO1rCNOqsEp5yQjbe1XG39Gp"; // gitleaks:allow (public token, not a secret)
const hosts = ["profitctl.com", "www.profitctl.com"];
const sent = new Set<SiteAction>();
let client: Promise<PostHog | null> | undefined;

function allowed() {
  return hosts.includes(location.hostname) && navigator.doNotTrack !== "1" &&
    !(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl;
}

/** Loads PostHog from this site's own files. It keeps nothing in the browser and records no sessions. */
function load() {
  return (client ??= import("posthog-js/dist/module.slim.no-external").then(({ posthog }) => {
    posthog.init(projectToken, {
      api_host: "https://us.i.posthog.com",
      ui_host: "https://us.posthog.com",
      cookieless_mode: "always",
      person_profiles: "never",
      capture_pageview: true,
      capture_pageleave: true,
      autocapture: false,
      capture_dead_clicks: false,
      capture_exceptions: false,
      capture_heatmaps: false,
      capture_performance: false,
      disable_session_recording: true,
      disable_surveys: true,
      disable_external_dependency_loading: true,
      advanced_disable_flags: true,
    });
    return posthog;
  }).catch(() => null));
}

/** Records a named action once per page. Nothing is sent when analytics are off. */
export function trackAction(action: SiteAction) {
  if (!allowed() || sent.has(action)) return;
  sent.add(action);
  void load().then((posthog) => posthog?.capture(action));
}

export function initializeAnalytics() {
  if (!allowed()) return;
  void load();
  document.addEventListener("click", (event) => {
    if (!event.isTrusted) return;
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>("a[href]");
    if (link?.href.startsWith("https://github.com/IntelIP/ProfitCtl/releases/download/")) trackAction("package_download_clicked");
  });
}
