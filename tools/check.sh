#!/bin/sh
# Vérification complète avant de publier : imports, lint, test de fumée, banc des bots.
# Usage : sh tools/check.sh   (depuis la racine du dépôt)
set -e
cd "$(dirname "$0")/.."
echo "== imports"; node tools/fix-imports.mjs
echo "== lint";    node tools/lint.mjs
echo "== fumée";   python3 tools/smoke.py
echo "== bots";    python3 tools/bench_bots.py
echo "== en ligne"; python3 tools/online_test.py
echo "Tout est vert."
