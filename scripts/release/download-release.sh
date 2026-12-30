#!/usr/bin/env bash
# Fetch a published release into dist/<tag> and verify its signature and checksums.
set -euo pipefail

TAG="${1:?usage: $0 <tag>}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
OUT_DIR="${ROOT}/dist/${TAG}"

mkdir -p "${OUT_DIR}"
gh release download "${TAG}" --repo "${PROFITCTL_RELEASE_REPO:-IntelIP/ProfitCtl}" --dir "${OUT_DIR}" --clobber \
  --pattern "profitctl_${TAG}_*.tar.gz" --pattern "profitctl_${TAG}_*.zip" \
  --pattern SHA256SUMS --pattern SHA256SUMS.sig

cd "${OUT_DIR}"
cosign verify-blob --key "${ROOT}/keys/profitctl-release-cosign.pub" --signature SHA256SUMS.sig --insecure-ignore-tlog=true SHA256SUMS
for archive in "profitctl_${TAG}_"*.tar.gz "profitctl_${TAG}_"*.zip; do
  grep -E "[[:space:]]\*?${archive}\$" SHA256SUMS
done | if command -v sha256sum >/dev/null 2>&1; then sha256sum -c -; else shasum -a 256 -c -; fi
