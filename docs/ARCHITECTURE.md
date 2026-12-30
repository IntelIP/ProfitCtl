# Architecture

## Core Layers

- `cmd/`: CLI command orchestration
- `internal/config`: parse + validation
- `internal/cost`: fixed/variable/total cost engines
- `internal/simulation`: scale + Monte Carlo engines
- `internal/pricing`: revenue + margin calculations
- `internal/covenant`: covenant rules and violations
- `internal/output`: CLI/JSON/Markdown rendering
- `internal/scanner`: file collection + LLM detection stack
- `pkg/types`: shared model types

## CI/CD Architecture

- Cloudflare Builds runs `scripts/ci/check.sh` for every push and reports to GitHub as `Workers Builds: profitctl-website`
- Canonical public release channel: GitHub Releases (sole release host)
- Public releases include detached Cosign signatures, SPDX JSON SBOMs, and the release verification public key
