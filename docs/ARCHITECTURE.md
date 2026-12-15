# Architecture de Loup de mer

Jeu de plateforme 2D multijoueur local, en JavaScript pur, sans étape de compilation : le navigateur charge directement les modules de `src/`. GitHub Pages sert le dépôt tel quel.

## Démarrer en local

Les modules ES ne se chargent pas en `file://`. Il faut un petit serveur :

```sh
python3 -m http.server 8000      # puis ouvrir http://localhost:8000
```

## Arborescence

```
index.html          page unique : écrans (menu, préparation, fin…) + canvas
css/style.css       tout le style
src/
  main.js           démarrage : registres, menu, entrées, boucle ; outils de test (window.__ldm)
  core/             socle commun à tout genre de jeu
    config.js         constantes (VERSION, physique, tailles, joueurs)
    state.js          état partagé : G (partie en cours), settings (réglages), cam, TOUR
    util.js           petites fonctions (clamp, rr, mulberry32…)
    rng.js            hasard de partie à graine (grand, gint)
    storage.js        sauvegarde locale versionnée (réglages, statistiques, historique)
  input/            entrées unifiées
    index.js          contrôleurs par joueur -> commande { dir, jump } à chaque pas
    keyboard.js       touches (+ raccourcis des écrans)
    gamepad.js        manettes (API Gamepad)
    touch.js          boutons tactiles
  engine/           moteur de plateforme
    geometry.js       collisions (solides, pentes, polygones, carré tournant)
    player.js         physique du joueur (updatePlayer)
    world.js          plateformes mobiles, blocs qui tombent, geysers, effritement
    camera.js         caméra qui suit / zoome
    orbs.js           perles de téléportation
    fx.js             particules
    sim.js            simulation d'un saut isolé (outil des bots)
  render/           dessin
    canvas.js         canvas + mise à l'échelle
    layers.js         décor précalculé en 3 calques (lointain, fond, premier plan)
    renderer.js       image complète (monde, écran partagé, HUD)
    world-draw.js     éléments dynamiques (plateformes mobiles, perles, zone, obstacles…)
    skins.js          personnages
    textures.js       matières (bois, roche…)
  maps/             une carte par fichier + kit de construction + registre (index.js)
  modes/            un mode par fichier + registre (index.js) + utilitaires (common.js)
  bots/             IA des bots (graphes de navigation, planification locale, Dropper)
  game/             partie (game.js : début, pas de simulation, fin, tournoi) et boucle (loop.js)
  ui/               menu, écrans, débogage (F3 + bandeau d'erreur)
tools/              vérifications et générateurs (voir plus bas)
docs/               cette documentation
```

## Le déroulement d'une image

`game/loop.js`, à chaque image de l'écran :

1. `padUiTick()` : manettes dans les menus (A, Start).
2. Simulation à **pas fixe de 1/120 s** (autant de pas que le temps écoulé) — `stepGame()` :
   plateformes mobiles → bots (`updateBots`) → **entrées** (`sampleInputs` : une commande par joueur) → physique de chaque joueur (`updatePlayer`) → règles du mode (`G.mode.update`).
3. Affichage **interpolé** entre les deux derniers pas (fluide quelle que soit la fréquence de l'écran), caméra, HUD.

La physique ne lit **jamais** le clavier : elle lit `p.cmd = { dir, jump }`. Clavier, manette, tactile et bots fournissent tous cette même commande. Le jeu en ligne pourra brancher un contrôleur « réseau » au même endroit.

## Les états partagés

- `G` (`core/state.js`) : la partie en cours (carte, joueurs, mode, temps…). Lecture directe partout ; on ne le remplace que par `setG()`.
- `settings` : les choix du menu, sauvegardés par `core/storage.js` (`saveSettings`, `loadSettings`).
- Une variable exportée par un module ne peut pas être réassignée par un autre (règle des modules ES) : le module propriétaire fournit un `setX()`.

## Ajouter un mode

1. Créer `src/modes/monmode.js` :

```js
export const ModeMonMode = {
  // fiche (menu, préparation)
  id: 'monmode', name: 'Mon mode',
  desc: 'Une phrase sous les boutons du menu.',
  rules: () => `Règles détaillées (HTML) affichées avant la partie.`,
  maps: ['epave', 'favelas'],          // cartes jouables (la première par défaut)
  players: { min: 2, max: 4 },
  time: 'duration',                    // 'duration' (Durée), 'round' (temps par manche) ou null
  timed: true,
  // roleName: i => …, skinFor: i => …  (rôle et personnage propres à un joueur, facultatif)

  // déroulement
  init() { /* créer G.players (newPlayer) et l'état du mode */ },
  onStart() { /* au « C'est parti ! » */ },
  update(dt) { /* règles, chaque pas pendant la partie ; endGame(texte) pour finir */ },
  canMove: p => true,                  // un joueur peut-il bouger ?
  onCrush(p) { /* écrasé par un bloc */ },
  canUseOrb: p => true,                // perles de téléportation
  center: () => ({ text: '1:23' }),    // HUD : texte central
  chips: () => G.players.map(p => ({ p, val: '' })),   // HUD : une pastille par joueur
  cdText: () => ['C\'est parti !', '#fff'],             // texte du compte à rebours
  results: () => ({ title, color, sub, rows: [{ p, txt, tag }] }),   // écran de fin, rangés du 1er au dernier
  // facultatif : drawWorld(ctx), drawScreen(ctx), camera(), views(), maxFall, hpBars, isWolf
};
```

2. L'ajouter à la liste dans `src/modes/index.js` (l'ordre = l'ordre du menu).
3. `node tools/fix-imports.mjs` (ajoute les imports), puis `sh tools/check.sh`.
4. Bots : leur objectif par mode est dans `botGoal()` (`src/bots/bots.js`). Sans branche dédiée, les bots se contentent de faire les cent pas : en ajouter une.

**Règles fermes du jeu** (voir CLAUDE.md) : aucun bonus ni malus de vitesse ou de saut, pour personne.

## Ajouter une carte

1. Créer `src/maps/macarte.js` avec un constructeur et un décor, sur le modèle des cartes existantes :
   - `newMap({ id, name, skin, W, H, FLOOR, … })`, puis les plateformes avec le kit (`P` plateforme, `Wv` mur, `S` pente… dans `maps/kit.js`). Les unités : `U` = taille d'une case de la grille, `m.L(k)` = hauteur de l'étage k.
   - `decorMaCarte(m)` fournit `paintFar`, `paintBack`, `paintFore` (dessinés une seule fois dans les calques) et `dynBack`, `dynFront` (animés).
   - Exporter la fiche : `export const MAP_MACARTE = { id, name, skin, thumbY, build: () => decorMaCarte(mapMaCarte()) };`
2. L'ajouter dans `src/maps/index.js`, et son id dans `maps` du ou des modes concernés.
3. Si des bots « marcheurs » y jouent : l'ajouter à `GRAPHS` dans `tools/gennav.py` puis `python3 tools/gennav.py macarte`.

## Ajouter un autre genre de jeu (vue de dessus, course…)

Le socle (`core/`, `input/`, `ui/`, `game/loop.js`) ne dépend pas du moteur de plateforme. Un nouveau genre aura son propre moteur (`src/<genre>/` : physique + dessin) et ses modes déclareront ce moteur. La séparation à faire le moment venu : `stepGame` et `render` appellent aujourd'hui directement le moteur de plateforme ; ils passeront par `G.engine.step()` / `G.engine.render()`.

## Jeu en ligne : ce qui est prêt, ce qui reste

Prêt : simulation à pas fixe ; commandes par joueur et par pas (`p.cmd`) ; hasard de partie à graine (`core/rng.js`, affichée par F3).
Reste : un contrôleur réseau dans `input/index.js` ; un serveur de mise en relation (WebRTC, GitHub Pages ne peut pas l'héberger) ; des bots déterministes (ils utilisent `Math.random` et un budget de temps de calcul : en ligne, seul l'hôte les ferait tourner).

## Éditeur de cartes : la piste

Les cartes sont aujourd'hui du code. L'éditeur produira des cartes en **données** (JSON : plateformes, murs, pentes, perles, apparitions, décor choisi parmi des thèmes) ; un chargeur `buildFromData(json)` utilisera le même kit. Les plateformes mobiles devront aussi devenir des données (`{ type: 'osc', ax, ay, period }`) au lieu de fonctions.

## Outils

| Commande | Rôle |
|---|---|
| `sh tools/check.sh` | tout vérifier avant de publier (imports, lint, fumée, bots) |
| `node tools/fix-imports.mjs` | recalcule les imports de tous les modules |
| `node tools/lint.mjs [--all]` | analyse statique (noms inconnus, réassignations…) |
| `python3 tools/smoke.py [--shots]` | lance chaque mode depuis le menu jusqu'à l'écran de fin |
| `python3 tools/bench_bots.py` | parties 100 % bots, signale les bots figés |
| `python3 tools/gennav.py [carte]` | régénère les graphes de navigation des bots |

Les outils Python demandent Playwright et Chrome ; les outils Node utilisent eslint et acorn.

En jeu : **F3** affiche images/s, temps de calcul et de dessin, graine, état des joueurs et des bots. Toute erreur JavaScript s'affiche dans un bandeau rouge.
