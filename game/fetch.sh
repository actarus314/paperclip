#!/usr/bin/env bash
# Downloads the game from decisionproblem.com (it is not redistributed in this repository)
# and checks that it is identical to the studied version (checksums.sha256).
# Exit code 2: the game changed online — the bot and the simulator must be checked again.
set -euo pipefail
cd "$(dirname "$0")"
for f in index2.html combat.js globals.js projects.js main.js; do
  curl -sfS -m 30 -o "$f" "https://www.decisionproblem.com/paperclips/$f"
done
if sha256sum -c --quiet checksums.sha256; then echo "game identical to the studied version"; else echo "THE GAME CHANGED ONLINE" >&2; exit 2; fi
