#!/usr/bin/env bash
# Guard entry point for the Claude hook, git hooks and CI. Usage: guard.sh <mode> [args]
# (modes: guard.mjs). Fail closed: if Node is missing or the guard crashes, exit 2 (= block).
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if ! command -v node >/dev/null 2>&1; then
  echo "Guard error (fail closed): node not found on PATH; install Node.js 22+." >&2
  exit 2
fi
node "$here/guard.mjs" "$@" || exit 2
