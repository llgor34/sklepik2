#!/usr/bin/env bash
# Runs every CI guard check locally — the same script GitHub CI runs (spec §14).
# Usage: bash scripts/guards/check-all.sh [--repo <dir>] [--base <ref>] [--head <ref>] [--branch <name>]
# Defaults: repo = this checkout, base = origin/main (or main), head = HEAD, branch = current branch.
# --repo: check another checkout with this script's code (CI: trusted main code, PR as data).
# Exit 0 = everything passed (CI "pipeline complete" would pass), 1 = something failed.
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd "$here/../.." && pwd)"
skills="$root/scripts/skills/generate.mjs"

base="" head="HEAD" branch=""
while [ $# -gt 0 ]; do
  case "$1" in
    --repo) root="$(cd "$2" && pwd)" || exit 1; shift 2 ;;
    --base) base="$2"; shift 2 ;;
    --head) head="$2"; shift 2 ;;
    --branch) branch="$2"; shift 2 ;;
    *) echo "unknown option $1" >&2; exit 1 ;;
  esac
done
cd "$root" || exit 1
export GUARD_REPO_ROOT="$root"
if [ -z "$base" ]; then
  if git rev-parse --verify --quiet origin/main >/dev/null; then base="origin/main"; else base="main"; fi
fi
[ -z "$branch" ] && branch="$(git rev-parse --abbrev-ref HEAD)"

failed=()
step() {
  local name="$1"; shift
  echo "── $name"
  if "$@"; then echo "   ✓ $name"; else echo "   ✗ $name"; failed+=("$name"); fi
}

scan_changed_scripts() {
  local status=0 file
  # Scans the committed content at $head (not the working tree).
  while IFS= read -r file; do
    git show "$head:$file" | node "$here/scan.mjs" - --kind script >/dev/null || { echo "   script scanner flagged $file (run: bash scripts/guards/scan.sh $file)"; status=1; }
  done < <(git -c core.quotePath=false diff --name-only --diff-filter=AM "$base...$head" -- '*.sh' '*.mjs' '*.js' '*.ps1' '*.cmd' '*.py' ':!scripts/guards/**' ':!scripts/skills/**')
  return $status
}

echo "Guard checks: $branch ($head) against $base"
step "guard tests" node --test --test-reporter=dot "$here/tests/"
step "skills match spec Appendix A" node "$skills" --check
step "repository checks (ownership, tests, secrets, migrations, dependencies, downloads, changelog)" \
  node "$here/guard.mjs" ci --base "$base" --head "$head" --branch "$branch"
step "script scan of changed scripts" scan_changed_scripts

echo
if [ ${#failed[@]} -eq 0 ]; then
  echo "✓ pipeline complete — all checks passed"
  exit 0
fi
echo "✗ ${#failed[@]} check(s) failed: ${failed[*]}"
exit 1
