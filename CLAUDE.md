# Loup de mer — consignes pour Claude

Jeu de plateforme 2D multijoueur local (2 à 6 joueurs, bots possibles, jeu en ligne), publié sur GitHub Pages depuis la branche `main`. L'auteur, Clément, écrit en français : répondre, commenter le code et rédiger les commits en français.

## Avant de modifier

- Lire `docs/ARCHITECTURE.md` (arborescence, boucle, comment ajouter un mode ou une carte).
- Pas d'étape de compilation : des modules ES chargés tels quels. Tester avec un serveur local (`python3 -m http.server`), jamais en `file://`.

## Après chaque modification

1. `node tools/fix-imports.mjs` — recalcule les imports (ne pas les écrire à la main).
2. `sh tools/check.sh` — lint, test de fumée de tous les modes, banc des bots, jeu en ligne. Doit être vert.
3. Carte ou physique modifiée (saut, vitesse, gravité, plateformes) : `python3 tools/gennav.py` puis `python3 tools/genwheel.py` (carré, étoile) et `node tools/bots/tables.mjs` pour régénérer les graphes et les tables des bots (`docs/BOTS.md`).
4. Monter `VERSION` dans `src/core/config.js` et ajouter une ligne dans `CHANGELOG.md`. Si les joueurs voient la différence : une nouveauté de plus en haut de `NEWS` (`src/ui/news.js`, « À la une » du salon), avec son illustration.
5. Commit en français, sur une branche ; `main` = ce que les joueurs voient.

## Règles fermes du jeu (demandées et répétées par Clément)

- **Aucun boost** : ni vitesse, ni saut, ni projection, dans aucun mode, ni pour les chasseurs ni pour les évadés. Tout le monde (bots compris) a la même vitesse de pointe ; le curseur de sensibilité ne règle que la réactivité.
- **Un saut par appui** : rester appuyé ne relance pas de saut. Le saut monte juste au-dessus d'un étage : on passe à ras des plateformes.
- **Cartes sur une grille cohérente** : plateformes alignées, angles et pentes doux ; aucune plateforme ni élément de décor qui finit dans le vide ; une logique de parcours, pas un fouillis.
- **Lisibilité** : le fond se distingue nettement des éléments jouables, sans être trop sombre ; visuel soigné, simple mais pas enfantin, pas trop géométrique.
- **Pas de nom au-dessus des personnages** : les rôles se signalent par des flèches (loup, épervier…).
- **Bots** : forts et spécialisés par mode ; niveaux Débutant, Intermédiaire, Avancé, Impossible ; il reste toujours au moins un humain dans une partie normale.
- Interface en français, clavier AZERTY par défaut (les touches sont lues par position : `e.code`).

## Conventions de code

- Un mode = un fichier dans `src/modes/` ; une carte = un fichier dans `src/maps/` ; les déclarer dans le `index.js` du dossier.
- La physique ne lit que `p.cmd` ; toute nouvelle entrée passe par `src/input/`.
- Le hasard qui change le déroulement passe par `grand()` / `gint()` (`src/core/rng.js`) ; `Math.random` seulement pour le visuel.
- Jeu en ligne : l'état d'un mode vit dans `G` et sur les joueurs, en données simples (pas de fonctions, pas de canvas) : il est alors transmis tout seul. Tester avec `python3 tools/online_test.py`.
- Nouvelle donnée à garder entre deux visites : `src/core/storage.js` (augmenter sa VERSION et écrire la migration si le format change).
- Comptes (Supabase) : `src/account/` et `supabase/1-schema.sql` (relançable). Les points se calculent dans la base, jamais sur l'appareil, à partir d'un ticket ouvert par le serveur au début de la partie (voir `docs/COMPTES.md`) ; ne jamais faire confiance à une durée, un score ou des adversaires envoyés par le jeu. Toute fonction réservée à l'admin appelle `ldm_need_admin()`. Tester avec `python3 tools/accounts_test.py`.
- Commentaires courts, en français, qui disent le pourquoi.
