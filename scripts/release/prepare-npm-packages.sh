#!/usr/bin/env bash
# Build the npm packages from release archives already in dist/<tag>.
set -euo pipefail

TAG="${1:-}"
VERSION="${TAG#v}"
if [[ ! "${VERSION}" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]]; then
  echo "usage: $0 <tag>, for example v0.1.5" >&2
  exit 1
fi

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
RELEASE_DIR="${ROOT}/dist/${TAG}"
OUT_DIR="${RELEASE_DIR}/npm"
STAGE_DIR="$(mktemp -d)"
trap 'rm -rf "${STAGE_DIR}"' EXIT

node "${ROOT}/packages/profitctl/scripts/stage-release.js" "${TAG}" "${RELEASE_DIR}" "${STAGE_DIR}"

rm -rf "${OUT_DIR}"
mkdir -p "${OUT_DIR}"
for package in "${STAGE_DIR}"/*/; do
  npm pack "${package}" --pack-destination "${OUT_DIR}" --ignore-scripts --silent
done
