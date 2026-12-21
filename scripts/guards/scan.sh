#!/usr/bin/env bash
# Script and content scanner (spec §14). Usage: scan.sh <file|-> [--kind script|fetched]   (- = read stdin)
# Exit 0 = allow, 1 = ask (flagged), 2 = block. Prints the flags as JSON.
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
command -v node >/dev/null 2>&1 || { echo "scan: node not found (fail closed)" >&2; exit 2; }
node "$here/scan.mjs" "$@"
