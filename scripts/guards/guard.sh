#!/usr/bin/env bash
# Shared guard entry point for Claude Code hooks, git hooks and CI (spec §14).
# Usage: guard.sh <mode> [args]   — modes are listed in guard.mjs.
# Fail closed: if Node is missing or the guard crashes, exit 2 (= block).
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export NODE_USE_ENV_PROXY=1
if ! command -v node >/dev/null 2>&1; then
  echo "Guard error (fail closed): node not found on PATH; install Node.js 24+." >&2
  exit 2
fi
node "$here/guard.mjs" "$@"
code=$?
[ "$code" -eq 0 ] && exit 0
exit 2
