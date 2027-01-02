#!/usr/bin/env bash
# Every check of this repository. Cloudflare Builds runs it for each push, and it runs the
# same way on a Mac: bash scripts/ci/check.sh [go|install|website|security|dead-code]...
# No provider calls. The groups run side by side; one failure fails all.
set -uo pipefail
cd "$(dirname "$0")/../.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/logs"
# The Go version of go.mod, not whatever the machine has.
GOTOOLCHAIN=go$(awk '$1 == "go" { print $2 }' go.mod)
export GOTOOLCHAIN

go_checks() {
  local unformatted total floor
  unformatted=$(git ls-files -z '*.go' | xargs -0 "$(go env GOROOT)/bin/gofmt" -l)
  if [ -n "$unformatted" ]; then echo "Not formatted: $unformatted"; return 1; fi
  go mod tidy
  git diff --exit-code go.mod go.sum
  go vet ./...
  go run scripts/judge_cost_standards.go skills/profitctl-cost-aware/references/templates \
    test/fixtures/assessment_valid.json test/fixtures/agent_recommendation_valid.md
  go test ./... -coverprofile="$work/coverage.out" -covermode=atomic
  total=$(go tool cover -func="$work/coverage.out" | awk '/^total:/ { gsub("%", "", $NF); print $NF }')
  floor=$(tr -d '[:space:]' <.coverage-floor)
  echo "coverage total $total%; floor $floor%"
  awk -v total="$total" -v floor="$floor" 'BEGIN { exit (total + 0 < floor + 0) }'
  go run ./scripts/scoreboard --cases test/scoreboard --floor test/scoreboard/floor.json
  GOBIN="$work/go-bin" go install ./cmd/profitctl
  test "$("$work/go-bin/profitctl" --version)" = "profitctl dev"
}

# Cloudflare's build machines have no root user to install packages with. This unpacks
# Ubuntu's own, whose signatures apt has checked, in a folder of ours.
unpack() {
  local dir apt deb
  dir=$(mktemp -d)
  mkdir -p "$dir"/{lists,archives}/partial "$dir/debs" "$dir/root"
  apt=(apt-get -qq -o "Dir::State::Lists=$dir/lists" -o "Dir::Cache=$dir" -o "Dir::Cache::Archives=$dir/archives")
  "${apt[@]}" update && (cd "$dir/debs" && "${apt[@]}" download "$@") || return
  for deb in "$dir"/debs/*.deb; do dpkg-deb -x "$deb" "$dir/root" || return; done
  export PATH="$PATH:$dir/root/usr/bin"
}

install_checks() {
  if [ "${WORKERS_CI:-}" = 1 ]; then unpack zip; fi
  local tag=v0.0.0-ci root=$PWD dist file archive
  dist=dist/$tag
  bash -n scripts/install.sh
  bash scripts/release/build-artifacts.sh "$tag"
  bash scripts/release/create-checksums.sh "$tag"
  archive=profitctl_${tag}_linux_amd64
  tar -tzf "$dist/$archive.tar.gz" >"$work/archive"
  for file in profitctl-standards skills/profitctl-cost-aware/{SKILL.md,agents/openai.yaml,scripts/run_profitctl_scenarios.py,bin/profitctl,bin/profitctl-standards}; do
    grep -Fx "$archive/$file" "$work/archive"
  done

  (cd packages/profitctl && node --test)
  bash scripts/release/prepare-npm-packages.sh "$tag"
  npm install -g --silent --prefix "$work/pnpm" pnpm@12.31.0
  # The programs themselves: a version manager's stand-ins need the real home folder, which this test hides.
  PATH="$work/pnpm/bin:$(dirname "$(node -p process.execPath)"):$(dirname "$(bun -e 'console.log(process.execPath)')"):$PATH" \
    node scripts/release/smoke-npm-packages.mjs "$dist/npm" npm pnpm bun

  local mirror=$work/mirror bin=$work/bin home=$work/home codex=$work/codex skill
  mkdir -p "$mirror/releases/$tag" "$mirror/current" "$bin" "$home"
  cp "$dist/profitctl_${tag}_"* "$dist/SHA256SUMS" "$mirror/releases/$tag/"
  printf '{"latest":"%s"}\n' "$tag" >"$mirror/current/index.json"
  PROFITCTL_DOWNLOAD_BASE_URL="file://$mirror" PROFITCTL_VERSION=$tag PROFITCTL_INSTALL_DIR="$bin" \
    CODEX_HOME="$codex" HOME="$home" bash scripts/install.sh
  skill=$codex/skills/profitctl-cost-aware
  test -f "$skill/SKILL.md"
  test -f "$skill/agents/openai.yaml"
  test -x "$skill/scripts/run_profitctl_scenarios.py"
  test -x "$skill/bin/profitctl"
  test -x "$skill/bin/profitctl-standards"
  "$bin/profitctl" mcp --workspace-root "$root" </dev/null
  PATH=/usr/bin:/bin python3 "$skill/scripts/run_profitctl_scenarios.py" --template cloud-run-ai-saas |
    jq -e '.status == "ok" and (.scenarios | length == 1)'
  "$skill/bin/profitctl-standards" "$skill/references/templates/cloud-run-ai-saas.yml" | jq -e '.passed == true'
  env -i HOME="$home" PATH="$bin:/usr/bin:/bin" TAG="$tag" CONFIG_FILE="$root/examples/mix_profit.yml" \
    CATALOG_FILE="$root/test/fixtures/provider_catalog_valid.yml" sh -eu <<'EOF'
test "$(command -v profitctl)" = "${PATH%%:*}/profitctl"
test "$(profitctl --version)" = "profitctl $TAG"
test "$(profitctl version)" = "profitctl $TAG"
profitctl --help >/dev/null
profitctl validate -f "$CONFIG_FILE" >/dev/null
profitctl doctor -f "$CONFIG_FILE" --catalog "$CATALOG_FILE" >/dev/null
set +e
output=$(profitctl doctor -f "$HOME/missing-profit.yml" --catalog "$HOME/missing-catalog.yml" 2>&1)
status=$?
set -e
test "$status" -eq 2
for line in "[fail] config:" "profitctl init --file" "[fail] catalog:" "no fallback or local state change was performed"; do
  printf '%s\n' "$output" | grep -F "$line" >/dev/null
done
EOF
  # The packaged programs on this machine's own system. The other systems: CONTRIBUTING.md.
  python3 scripts/release/smoke-native.py "$dist" "$tag"
}

website_checks() {
  bash scripts/ci/release.test.sh
  cd website
  bun install --frozen-lockfile
  bun run check:wrangler
  bun run typecheck
  bun run build
  env -u WRANGLER_CI_OVERRIDE_NAME node_modules/.bin/wrangler deploy --dry-run --outdir "$work/worker"
}

# fetch <address> <sum on Linux> <sum on a Mac>: a file, checked against the sum of its release.
fetch() {
  local sum=$2
  [ "$(uname -s)" = Darwin ] && sum=$3
  curl -fsSL --retry 3 -o "$work/${1##*/}" "https://github.com/$1"
  echo "$sum  $work/${1##*/}" | shasum -a 256 --check --strict
}

security_checks() {
  local gitleaks=linux_x64 trivy=Linux-64bit osv=linux_amd64 status=0
  case "$(uname -sm)" in
    "Linux x86_64") ;;
    "Darwin arm64") gitleaks=darwin_arm64 trivy=macOS-ARM64 osv=darwin_arm64 ;;
    *) echo "No scanners for this system."; return 1 ;;
  esac
  fetch "gitleaks/gitleaks/releases/download/v8.30.0/gitleaks_8.30.0_$gitleaks.tar.gz" \
    79a3ab579b53f71efd634f3aaf7e04a0fa0cf206b7ed434638d1547a2470a66e b251ab2bcd4cd8ba9e56ff37698c033ebf38582b477d21ebd86586d927cf87e7
  fetch "aquasecurity/trivy/releases/download/v0.69.3/trivy_0.69.3_$trivy.tar.gz" \
    1816b632dfe529869c740c0913e36bd1629cb7688bd5634f4a858c1d57c88b75 a2f2179afd4f8bb265ca3c7aefb56a666bc4a9a411663bc0f22c3549fbc643a5
  fetch "google/osv-scanner/releases/download/v2.3.3/osv-scanner_$osv" \
    777b4bb7ddd10bdcc8a1aa398d37d05e91e866e7586f9cff3fca2f72b8153033 ef72b1af51ee4c72dcf7286771353b363e5901c998020f41ac0079fb50026fa0
  tar -xzf "$work/gitleaks_8.30.0_$gitleaks.tar.gz" -C "$work" gitleaks
  tar -xzf "$work/trivy_0.69.3_$trivy.tar.gz" -C "$work" trivy
  chmod +x "$work/osv-scanner_$osv"

  # A build may start from a shallow clone. The scan covers the whole history or fails.
  if [ "$(git rev-parse --is-shallow-repository)" = true ]; then git fetch --quiet --unshallow; fi
  "$work/gitleaks" git --redact=100 --no-banner --log-opts=HEAD .
  # Known problems are listed and don't fail the check, as before. A scanner that breaks does.
  uvx --from semgrep==1.154.0 semgrep scan --config p/default --metrics off --quiet --json --output "$work/semgrep.json" .
  jq -r '"semgrep: \(.results | length) findings", (.results[] | "  \(.extra.severity) \(.path):\(.start.line) \(.check_id | split(".") | last)")' "$work/semgrep.json"
  "$work/trivy" fs --quiet --scanners vuln,misconfig,secret --skip-dirs '**/node_modules' --skip-dirs dist \
    --format json --output "$work/trivy.json" .
  jq -r '[.Results[]? | .Target as $file | (.Vulnerabilities[]?, .Misconfigurations[]?, .Secrets[]?) | {file: $file, Severity}]
    | group_by(.file, .Severity)[] | "trivy: \(length) \(.[0].Severity) in \(.[0].file)"' "$work/trivy.json"
  "$work/osv-scanner_$osv" scan --recursive --all-packages --no-call-analysis=go --format json --output "$work/osv.json" . || status=$?
  if ((status > 1)); then return "$status"; fi
  jq -er '[.results[]?.packages[]? | select(.package.name != null)] | select(length > 0)
    | "osv: \(map(select(.vulnerabilities | length > 0)) | length) of \(length) packages have known problems"' "$work/osv.json"
}

dead_code_checks() { bash scripts/check-dead-code.sh; }

groups=("$@")
[ $# -gt 0 ] || groups=(go install website security dead-code)
pids=()
for group in "${groups[@]}"; do
  declare -F "${group//-/_}_checks" >/dev/null || { echo "Unknown group: $group" >&2; exit 2; }
  (
    trap - EXIT
    set -eo pipefail
    SECONDS=0
    trap 'echo "[$group: exit $? after ${SECONDS}s]"' EXIT
    "${group//-/_}_checks"
  ) >"$work/logs/$group" 2>&1 &
  pids+=($!)
done
failed=()
for i in "${!pids[@]}"; do
  lines=4
  [ "${groups[$i]}" = security ] && lines=60
  wait "${pids[$i]}" || { failed+=("${groups[$i]}"); lines=120; }
  printf '\n== %s\n' "${groups[$i]}"
  tail -n "$lines" "$work/logs/${groups[$i]}"
done
if [ ${#failed[@]} -gt 0 ]; then
  printf '\nFailed: %s\n' "${failed[*]}"
  exit 1
fi
printf '\nAll checks passed.\n'
