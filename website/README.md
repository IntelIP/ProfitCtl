# ProfitCtl Website

Static product website for ProfitCtl, built with Astro, React islands and
Tailwind CSS. It has a real CLI terminal demo, a cost calculator, documentation
at `/docs/`, and privacy, terms and license pages.

Colors and type come from `src/styles/intelip/themes/profitctl.css`. Homepage
copy shared by the page, its structured data and the Markdown versions lives in
`src/lib/content.ts` and `src/lib/docs.ts`.

## Env

- `PUBLIC_REPO_URL` for GitHub button links
- `PUBLIC_SITE_ORIGIN` for canonical metadata, the sitemap, and crawler guidance.
  The production origin defaults to `https://profitctl.com`.
  Set it to the actual public origin before deploying elsewhere.
- `GO_VERSION`: match `go.mod`.

## Analytics

`src/scripts/analytics.ts` sends page visits and a few named actions to the
"IntelIP websites" project in PostHog (US hosting). PostHog's code ships with the
site instead of loading from PostHog. It sets no cookies, stores nothing in the
browser, records no sessions and creates no visitor profiles.

It runs only on `profitctl.com` and `www.profitctl.com`, and stays off when Do Not
Track or Global Privacy Control is on. Content blockers can also stop it. PostHog
adds campaign labels (`utm_*`) from the link to each page visit.

| Action | Sent when a visitor |
| --- | --- |
| `setup_prompt_copied` | copies the prompt that sets up ProfitCtl with an agent |
| `command_copied` | copies a command |
| `calculator_used` | changes the calculator |
| `terminal_demo_started` | starts the terminal demo |
| `terminal_demo_completed` | reaches the end of the demo's comparison |
| `package_download_clicked` | clicks a release download |

Each action counts once per page. The project token in that file is public and can
only send events. Never put a personal API key (`phx_`) in the site.

`bun run test:analytics` checks all of this without sending anything, and runs with
every build. After a release, confirm that a page visit arrives in PostHog.

## Run

Install the Go version specified by `go.mod` and Bun 1.3.3. Both development and
production builds compile the current CLI for the browser.
```bash
bun install --frozen-lockfile
bun run dev
```

## Build

```bash
bun run build
bun run typecheck
```

The build produces static files in `dist/`, including `robots.txt` and
`sitemap.xml`. It checks the demo calculations, page metadata, social image,
headings, structured data, and local links. The terminal runs the actual CLI as
WebAssembly in a worker, against the fictional files in `examples/website_demo/`.
It validates a baseline, simulates rising usage, and compares a cheaper route.
On wide screens the story loops automatically. On phones, and with data saver on,
it loads only when a visitor selects a step. Selecting a step holds its result. Reduced-motion
settings show a single comparison without looping. Playback pauses when the demo is off screen or
the page is hidden. No provider calls or local-file access are enabled.

The build generates compressed WebAssembly, its matching Go runtime and
license, and scenario downloads in `public/demo/`. These assets are ignored by
Git and rebuilt for each deployment. The loader accepts either an already
decoded HTTP response or a compressed file. The real WebAssembly commands and
read-only workspace are checked by `scripts/check-terminal-demo.mjs`.

The separate calculator remains a simplified illustration. Neither it nor the
terminal scenario uses live provider prices.

The header and footer pair the ProfitCtl wordmark with the bold-plus
calculator mark. Browser icons and the sharing thumbnail use the Light River
greens. Icon links and the sharing image are versioned to refresh caches. Development credit appears on
both pages and in their structured metadata: IntelIP and Hudson Aikins.

Local source and a successful build do not establish publication
or search indexing. A merge into `main` deploys the website, so the maintainer who merges approves it.
Domain changes require maintainer approval.

Pages follow the browser light or dark preference.

The build also writes `/llms.txt`, `/llms-full.txt`, `/index.md`, `/docs.md`
and `/third-party-notices.txt`. The terminal demo runs in `bun run preview`;
the Astro dev server cannot load its WebAssembly runtime.

## Deploying as a Worker

Workers Builds for `profitctl-website` checks the whole repository, so it starts at its root.

| Setting | Value |
| --- | --- |
| Root directory | `/` |
| Build command | `bash scripts/ci/check.sh` |
| Deploy command, for `main` | `bash scripts/ci/release.sh` |
| Deploy command, for other branches | `true`: they deploy nothing |
| Build variables | `SKIP_DEPENDENCY_INSTALL=1`, `GO_VERSION=1.26.8`, `BUN_VERSION=1.3.3` |

`main` also has the secret `RELEASE_TOKEN`, a token that can change only this Worker.

A merge into `main` puts the website live by itself, once every check has passed. `scripts/ci/release.sh`
uploads a version, asks for every page of it on profitctl.com with a header that only its own requests carry,
gives it to all visitors and checks the pages again. If a check fails, the version before it stays or comes
back. To go back later, revert the change, or at once:
`npx wrangler versions deploy <version>@100% --name profitctl-website`. The end of each release's log has that
command filled in.
