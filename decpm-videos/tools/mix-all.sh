#!/usr/bin/env bash
# mix-all.sh — final mix for every DE-CPM reel (video + Hindi VO + music + SFX -> output/)
set -euo pipefail
cd "$(dirname "$0")/.."

for beats in shorts/decpm-*/beats.json; do
  id=$(python3 -c "import json,sys;print(json.load(open('$beats'))['id'])")
  comp=$(python3 -c "import json,sys;print(json.load(open('$beats'))['composition'])")
  echo "== mixing $id ($comp)"
  python3 tools/mix_free.py --comp "$comp" --id "$id"
done
echo "ALL MIXES DONE"
ls -la output/
