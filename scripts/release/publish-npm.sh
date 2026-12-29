#!/usr/bin/env bash
# Publish the npm packages for a release. Safe to run again: published versions are skipped.
set -euo pipefail

TAG="${1:-}"
MODE="${2:-}"
if [[ -z "${TAG}" || ( -n "${MODE}" && "${MODE}" != "--dry-run" ) ]]; then
  echo "usage: $0 <tag> [--dry-run]" >&2
  exit 1
fi

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
VERSION="${TAG#v}"
PACKAGES="${ROOT}/dist/${TAG}/npm"
CHANNEL=latest
[[ "${VERSION}" == *-* ]] && CHANNEL=next

publish() {
  local name="$1" file="$2"
  [[ -f "${file}" ]] || { echo "missing package: ${file}" >&2; exit 1; }
  if [[ "$(npm view "${name}@${VERSION}" version 2>/dev/null || true)" == "${VERSION}" ]]; then
    echo "${name}@${VERSION} is already published"
    return
  fi
  # MODE is empty or --dry-run.
  npm publish "${file}" --access public --tag "${CHANNEL}" ${MODE:+"${MODE}"}
}

# The launcher goes last, so nobody can install it before its programs exist.
for platform in darwin-arm64 darwin-x64 linux-arm64 linux-x64 win32-x64; do
  publish "profitctl-${platform}" "${PACKAGES}/profitctl-${platform}-${VERSION}.tgz"
done
publish profitctl "${PACKAGES}/profitctl-${VERSION}.tgz"
