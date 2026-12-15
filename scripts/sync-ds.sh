#!/usr/bin/env bash
# Build the Trinity-style vanilla bundle and copy it into the Ember app's
# public dir (Ember loads it from index.html as a plain <script>).
#   bash scripts/sync-ds.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "building trinity-ds vanilla bundle"
(cd "$ROOT/packages/trinity-ds" && npm run build)

echo "copying into apps/web/public/"
cp "$ROOT/packages/trinity-ds/dist/trinity-vanilla.iife.js" "$ROOT/apps/web/public/trinity-vanilla.js"

echo "done — rebuild the Ember app to pick it up:"
echo "  (cd apps/web && npx ember build --environment=production)"
