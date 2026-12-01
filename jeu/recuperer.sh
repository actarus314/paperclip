#!/usr/bin/env bash
# Télécharge le jeu depuis decisionproblem.com (il n'est pas redistribué dans ce dépôt)
# et contrôle qu'il est identique à la version étudiée (empreintes.sha256).
# Code 2 : le jeu a changé en ligne — le bot et le simulateur sont à revérifier.
set -euo pipefail
cd "$(dirname "$0")"
for f in index2.html combat.js globals.js projects.js main.js; do
  curl -sfS -m 30 -o "$f" "https://www.decisionproblem.com/paperclips/$f"
done
if sha256sum -c --quiet empreintes.sha256; then echo "jeu identique à la version étudiée"; else echo "LE JEU A CHANGÉ EN LIGNE" >&2; exit 2; fi
