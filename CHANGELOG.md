# Changelog

All notable changes to this project will be documented in this file.

## [Next]

### Added

- `profitctl system` cost lines can carry included usage, price tiers, a monthly minimum and usage rounding. Models can name the `month` they price.

### Changed

- `profitctl system evaluate` and `compare` refuse a price whose `stale_after` is before the month being priced.

## [0.1.5]

### Added

- npm packages for `npm install -g profitctl`, `pnpm add -g profitctl` and `bun add -g profitctl`, with one download per platform.
- `profitctl skill install` adds the agent skill to Codex and Claude Code after any install method.
- A short install address: `curl -fsSL https://profitctl.com/install.sh | bash`.

### Changed

- npm packages replace the all-platform Bun tarball.

### Fixed

- Upgrading with `install.sh` on a Mac could leave a program that macOS killed on launch.

## [0.1.4]

### Added

- Local system evidence inspection and versioned service/workload economics.
- Explicit change propagation, missing-input acquisition reports and sanitized Condere receipt summaries.
- Versioned economic decisions (`profitctl decision` and `profitctl mcp --decisions`) shared across Codex and Claude Code.
- Signed native installers, SPDX SBOMs, detached Cosign signatures, and Bun release tarball.
- Condere production template, synthetic cascading-cost examples and system-design walkthrough.

### Changed

- Reset the release version line to the `0.1.x` series to reflect current product maturity. (Previously published tags `v0.2.0`–`v0.4.0` were retired on GitHub; older Go module proxy entries remain immutable.)
- Exclude generated directories and symlinks from collection; include TOML and Dockerfile variants. Python source is opt-in for local inspection only.
- Recognize Modal in the maintained official-domain provider registry.
- Retired the stale VPS download mirror (`downloads.intelip.co`); GitHub Releases is the sole release host.

## [Unreleased]

### Added
- CI verification and release/deploy scripts.
- `profitctl detect` command for scanner/LLM analysis output.
- OSS baseline docs and governance files.
- Published-asset release smoke verification.
- Design-partner issue routing and maintainer workflow guidance.
- GitHub Actions PR/main verification workflow with stable `verify-go` and `verify-install-smoke` checks.
- Committed benchmark comparison reports for open-core and hybrid pricing scenarios.
- Release SBOM generation, detached Cosign signatures, and published verification key assets.

### Changed
- Canonical module/repository identity aligned to `IntelIP/ProfitCtl`.
- CLI exit behavior standardized.
- Installer checksum matching is more robust across common checksum formats.
- Simulation benchmarks are now discoverable through `go test -bench`.
- Public installer defaults now use GitHub Releases as the canonical source, with the Hostinger mirror available as an explicit override.
- Open-core packaging docs now define who the product is for, what stays free, and what the first paid layer should cover.
- Install docs use the release installer and Bun tarball. The Quick Start includes concrete output snippets.
- Release docs now include explicit archive, SBOM, and checksum verification steps.
