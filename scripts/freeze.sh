#!/usr/bin/env bash
# Freeze a reviewed build for the review loop.
# Usage: scripts/freeze.sh [dest]
# Fails if any gate fails. Prints: BUILD_ID<TAB>DEST
set -euo pipefail
cd "$(dirname "$0")/.."

python3 scripts/build.py >/dev/null
python3 scripts/build_hant.py >/dev/null
python3 scripts/check_company_knowledge.py >/dev/null
python3 scripts/check_full_knowledge.py >/dev/null
python3 scripts/verify.py >/dev/null

ID=$(
  {
    git rev-parse HEAD
    find scripts knowledge assets src -type f -print0 | sort -z | xargs -0 shasum -a 256
  } | shasum -a 256 | cut -c1-12
)

DEST="${1:-/tmp/frozen/$ID}"
rm -rf "$DEST"
mkdir -p "$DEST"
cp -R site/ "$DEST/"
printf '%s\n' "$ID" > "$DEST/BUILD_ID"
printf '%s\t%s\n' "$ID" "$DEST"
