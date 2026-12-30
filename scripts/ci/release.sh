#!/usr/bin/env bash
# Puts main live by itself. Cloudflare Builds runs this on main after scripts/ci/check.sh
# passed, with the site that the check left in website/dist/. The new version first answers only this
# script's own requests on the real address. If it fails there, or right after the switch, the
# version before it stays or comes back.
set -euo pipefail
cd "$(dirname "$0")/../../website"
site=https://profitctl.com
worker=profitctl-website
wrangler=${WRANGLER:-node_modules/.bin/wrangler}
# Only main's build has this token, and it can change only this Worker.
if [ -n "${RELEASE_TOKEN:-}" ]; then export CLOUDFLARE_API_TOKEN=$RELEASE_TOKEN; fi
commit=$(git rev-parse --short=12 HEAD)
# The version that answers.
answering() { curl -fsS -m 15 "$@" "$site/health" | jq -r .version; }

# A slower build of an older commit must not replace a newer one.
if [ "$(git ls-remote origin refs/heads/main | cut -f1)" != "$(git rev-parse HEAD)" ]; then
  echo "main has moved on. Its newest build does the release."
  exit 0
fi
old=$("$wrangler" deployments status --name "$worker" --json | jq -r '.versions | if length == 1 then .[0].version_id else empty end')
if [ -z "$old" ]; then echo "Two versions share the visitors. Finish that release first." >&2; exit 1; fi

put_back() {
  local status=$?
  if [ "$status" != 0 ]; then
    echo "The release failed. Every visitor gets the version before it: $old" >&2
    "$wrangler" versions deploy "$old@100%" --name "$worker" --message "Undo $commit" -y
  fi
  exit "$status"
}
# Three answers in a row, because a switch takes some seconds to reach every place.
wait_for_new() {
  local seen=0 try
  for try in $(seq 1 40); do
    if [ "$(answering "$@" || true)" = "$new" ]; then seen=$((seen + 1)); else seen=0; fi
    if [ "$seen" = 3 ]; then return; fi
    sleep "${PAUSE:-2}"
  done
  echo "The new version does not answer on $site." >&2
  return 1
}
# Every page of this build.
pages() {
  local file path
  while IFS= read -r file; do
    path=${file#dist}
    curl -fsSL -m 15 -o /dev/null "$@" "$site${path%index.html}" || { echo "Failed: $site${path%index.html}" >&2; return 1; }
  done < <(find dist -name index.html)
}

output=$(mktemp)
WRANGLER_OUTPUT_FILE_PATH=$output "$wrangler" versions upload --name "$worker" --tag "$commit" --message "main at $commit"
new=$(jq -r 'select(.type == "version-upload") | .version_id' "$output")
if [ -z "$new" ]; then echo "The upload gave no version." >&2; exit 1; fi

trap put_back EXIT
"$wrangler" versions deploy "$new@0%" "$old@100%" --name "$worker" --message "Try $commit without visitors" -y
only_us=(-H "Cloudflare-Workers-Version-Overrides: $worker=\"$new\"")
wait_for_new "${only_us[@]}"
pages "${only_us[@]}"
"$wrangler" versions deploy "$new@100%" --name "$worker" --message "Release $commit" -y
wait_for_new
pages
echo "$site now runs $commit. To go back: npx wrangler versions deploy $old@100% --name $worker"
