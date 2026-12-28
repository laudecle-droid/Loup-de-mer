#!/bin/sh
# Vérification complète avant de publier : imports, lint, test de fumée, banc des bots, en ligne, comptes.
# Usage : sh tools/check.sh   (depuis la racine du dépôt)
set -e
cd "$(dirname "$0")/.."
echo "== imports"; node tools/fix-imports.mjs
echo "== lint";    node tools/lint.mjs
echo "== fumée";   python3 tools/smoke.py
echo "== formats d'écran"; python3 tools/formats_test.py
echo "== bots";    python3 tools/bench_bots.py
echo "== bots bloqués"; python3 tools/bloque_test.py; python3 tools/grenier_test.py; python3 tools/haut_test.py; python3 tools/sauts_test.py; node tools/bots/perche.mjs avance 4; node tools/bots/attente.mjs avance 2
echo "== films"; python3 tools/film_test.py
echo "== épervier"; python3 tools/epervier_test.py
echo "== en ligne"; python3 tools/online_test.py
echo "== tournoi en ligne"; python3 tools/tour_test.py; python3 tools/tournoi_test.py
echo "== spectateurs"; python3 tools/watch_test.py
echo "== chargement"; python3 tools/charge_test.py; python3 tools/qualite_test.py
echo "== mise à jour"; python3 tools/version_test.py; python3 tools/versions_salon_test.py
echo "== choix de carte"; python3 tools/picker_test.py; python3 tools/reperes_test.py
echo "== serveur de mise en relation en panne"; python3 tools/reseau_test.py
echo "== messages piégés"; python3 tools/attaque_test.py
echo "== six joueurs en ligne"; python3 tools/six_test.py
echo "== joueurs locaux en ligne"; python3 tools/locals_test.py
echo "== Déneigeuse"; python3 tools/course_test.py; python3 tools/missions_test.py; python3 tools/balade_test.py; python3 tools/boules_test.py; python3 tools/evenements_test.py; python3 tools/rapporter_test.py; python3 tools/doigt_test.py
echo "== Déneigeuse en ligne"; python3 tools/neige_test.py
if command -v psql >/dev/null 2>&1; then echo "== points jeu = serveur"; python3 tools/points_test.py; echo "== anti-triche"; python3 tools/cheat_test.py; echo "== sécurité de la base"; python3 tools/secu_test.py; echo "== comptes"; python3 tools/accounts_test.py; echo "== saison"; python3 tools/season_test.py 2>/dev/null; echo "== saison, côté joueur"; python3 tools/season_ui_test.py; echo "== objets exclusifs"; python3 tools/exclu_test.py
else echo "== comptes : PostgreSQL absent, test sauté"; fi
echo "Tout est vert."
