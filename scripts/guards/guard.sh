#!/usr/bin/env bash
# Shared guard entry point for Claude Code hooks, git hooks and CI (spec §14).
# Usage: guard.sh <mode> [args]   — modes are listed in guard.mjs, plus check-all.
#
# Trusted copy (SEC-001/002): the guard code that runs is the one on main
# (origin/main, else main), extracted into a cache folder — never the working tree.
# A branch that edits the guards cannot weaken the checks on itself; guard changes
# take effect once merged. Until main has guards (first task), the working tree is used.
# Fail closed: if Node is missing or the guard crashes, exit 2 (= block).
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd "$here/../.." && pwd)"
export NODE_USE_ENV_PROXY=1
export GUARD_REPO_ROOT="$root"

if ! command -v node >/dev/null 2>&1; then
  echo "Guard error (fail closed): node not found on PATH; install Node.js 24+." >&2
  exit 2
fi

trusted_home() {
  local ref sha cache tmp
  # Full ref names: a tag or branch called "origin/main" cannot stand in for main (TASK-002 SEC-003).
  for ref in refs/remotes/origin/main refs/heads/main; do
    sha="$(git -C "$root" rev-parse --verify --quiet "$ref^{commit}" 2>/dev/null)" || continue
    git -C "$root" cat-file -e "$sha:scripts/guards/guard.mjs" 2>/dev/null || return 1
    cache="${XDG_CACHE_HOME:-$HOME/.cache}/breakpoint-guards/$sha"
    if [ ! -f "$cache/scripts/guards/guard.mjs" ]; then
      mkdir -p "$(dirname "$cache")" || return 1
      tmp="$(mktemp -d "$(dirname "$cache")/tmp.XXXXXX")" || return 1
      git -C "$root" archive "$sha" scripts/guards scripts/skills | tar -x -C "$tmp" || { rm -rf -- "$tmp"; return 1; }
      mv -- "$tmp" "$cache" 2>/dev/null || rm -rf -- "$tmp"   # another hook won the race
    fi
    echo "$cache"
    return 0
  done
  return 1
}

home="$(trusted_home)" || home="$root"
# check-all: the full CI check set, run by the trusted copy against this checkout.
if [ "$1" = "check-all" ]; then
  shift
  bash "$home/scripts/guards/check-all.sh" --repo "$root" "$@" && exit 0
  exit 1
fi
node "$home/scripts/guards/guard.mjs" "$@"
code=$?
[ "$code" -eq 0 ] && exit 0
exit 2
