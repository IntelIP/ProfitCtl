#!/usr/bin/env bash
# Tries release.sh against a pretend Cloudflare: nothing leaves this machine.
set -euo pipefail
cd "$(dirname "$0")/../.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/bin" "$work/repo/scripts/ci" "$work/repo/website/dist/docs"
cp scripts/ci/release.sh "$work/repo/scripts/ci/"
touch "$work/repo/website/dist/index.html" "$work/repo/website/dist/docs/index.html"
export STATE=$work/state PAUSE=0 WRANGLER=$work/bin/wrangler PATH=$work/bin:$PATH HEAD=aaaaaaaaaaaa

cat >"$work/bin/git" <<'FAKE'
#!/usr/bin/env bash
case "$1" in
  ls-remote) printf '%s\trefs/heads/main\n' "${MAIN:-$HEAD}" ;;
  rev-parse) echo "$HEAD" ;;
esac
FAKE
cat >"$work/bin/wrangler" <<'FAKE'
#!/usr/bin/env bash
case "$1 $2" in
  "deployments status") echo '{"versions":[{"version_id":"old","percentage":100}]}' ;;
  "versions upload") echo '{"type":"version-upload","version_id":"new"}' >"$WRANGLER_OUTPUT_FILE_PATH" ;;
  "versions deploy") shift 2; while [[ "$1" == *@* ]]; do printf '%s ' "$1"; shift; done >>"$STATE"; echo >>"$STATE" ;;
esac
FAKE
# Fails for a page when BROKEN says so: "try" before the switch, "live" after it.
cat >"$work/bin/curl" <<'FAKE'
#!/usr/bin/env bash
stage=live version=old
if [[ "$*" == *'Version-Overrides: '*'"new"'* ]]; then stage=try version=new; fi
if [ "$(tail -n 1 "$STATE")" = "new@100% " ]; then version=new; fi
case "${!#}" in
  */health) echo "{\"ok\":true,\"version\":\"$version\"}" ;;
  */docs/) [ "${BROKEN:-}" != "$stage" ] ;;
esac
FAKE
chmod +x "$work"/bin/*

# try <name> <exit code> <the deployments it should make> [settings]
try() {
  local name=$1 code=$2 want=$3 got status=0
  shift 3
  : >"$STATE"
  env "$@" bash "$work/repo/scripts/ci/release.sh" >"$work/log" 2>&1 || status=$?
  got=$(tr -d '\n' <"$STATE")
  if [ "$status" != "$code" ] || [ "$got" != "$want" ]; then
    echo "FAIL $name: exit $status, deployments: $got"; cat "$work/log"; exit 1
  fi
  echo "ok   $name"
}
try "a good version goes live" 0 "new@0% old@100% new@100% " A=
try "a bad page never reaches a visitor" 1 "new@0% old@100% old@100% " BROKEN=try
try "a page that breaks after the switch brings the old version back" 1 "new@0% old@100% new@100% old@100% " BROKEN=live
try "an older commit releases nothing" 0 "" MAIN=bbbbbbbbbbbb
