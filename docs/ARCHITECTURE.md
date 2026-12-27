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
manifest.webmanifest, sw.js, icons/   installation sur l'écran d'accueil (sw.js : réseau d'abord, copie locale hors connexion)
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
  cosmetics/        tenues : catalogue (catalog.js), dessin (draw.js, extras.js), qui porte quoi (looks.js)
  bots/             IA des bots (graphes de navigation, planification locale, Dropper)
  game/             partie (game.js : début, pas de simulation, fin, tournoi) et boucle (loop.js)
  net/              jeu en ligne (transport, instantanés, hôte et invités)
  ui/               menu, écrans, jeu en ligne, débogage (F3 + bandeau d'erreur)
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
   - Éléments optionnels (voir `maps/neige.js`) : `ice: true` sur une plateforme ou une pente (glisse, élan sur les pentes de glace, projection au bout) ; plusieurs pentes qui forment une courbe partagent `sl.chain` (tableau des pentes) pour qu'on y reste collé ; `m.water` (rectangles d'eau : ralenti, brasse) ; `m.rot` en étoile (`shape: 'star'`, découpée en pièces convexes) ; `m.cannon` (boules de neige, état dans `G.snow`).
3. Si des bots « marcheurs » y jouent : l'ajouter à `GRAPHS` dans `tools/gennav.py` puis `python3 tools/gennav.py macarte`.

## Ajouter un autre genre de jeu (vue de dessus, course…)

Le socle (`core/`, `input/`, `ui/`, `game/loop.js`) ne dépend pas du moteur de plateforme. Un nouveau genre aura son propre moteur (`src/<genre>/` : physique + dessin) et ses modes déclareront ce moteur. La séparation à faire le moment venu : `stepGame` et `render` appellent aujourd'hui directement le moteur de plateforme ; ils passeront par `G.engine.step()` / `G.engine.render()`.

## Jeu en ligne (`src/net/`)

- **Transport** (`transport.js`) : WebRTC pair à pair avec PeerJS (chargé depuis jsDelivr au premier usage). La mise en relation passe par le serveur public gratuit de PeerJS ; ensuite les données vont d'un navigateur à l'autre. Avec `?net=local` dans l'adresse, deux onglets du même navigateur se parlent sans Internet (tests) ; `&lag=80` simule 80 ms de retard.
- **Hôte** : son navigateur fait tourner la vraie partie (règles, bots). Les joueurs distants ont un contrôleur `net` qui joue leurs commandes reçues, une par pas. ~30 fois par seconde, il envoie un instantané.
- **Instantanés** (`codec.js`) : génériques. Tout ce qu'un mode range dans `G` ou sur les joueurs (nombres, textes, tableaux, objets simples, références à un joueur ou à une plateforme) est transmis automatiquement ; seuls les champs modifiés partent. **Conséquence pour un nouveau mode** : garder son état dans `G` / les joueurs en données simples, et il fonctionne en ligne sans rien ajouter. Les effets visuels (`addPart`) sont recopiés chez les invités.
- **Invité** : il simule son propre personnage tout de suite avec ses commandes (prédiction), et quand l'hôte confirme, il repart de la position de l'hôte et rejoue les commandes pas encore confirmées (réconciliation, l'écart est lissé). Les autres joueurs sont affichés 100 ms dans le passé, entre deux instantanés.
- Messages : `hello`/`welcome`/`refuse`, `lobby`, `ready`, `where`, `start`, `in` (commandes), `snap`, `end`, `bye`/`closed`, `ping`/`pong`. Hôte et invités doivent avoir la même `VERSION`.
- **Salon = écran d'accueil** (`src/ui/online.js`, refait en 25.0) : la scène (`stage.js`) occupe tout l'écran. En bas à gauche, le résumé de la partie (`#btnParty`) ouvre le panneau « La partie » (`#shCfg`, `paintCfg` de `menu.js` ; verrouillé pour un invité, qui voit les réglages du chef) ; au centre, les joueurs de cet écran (`#shLoc`, `settings.localExtra`, `settings.devices[k]`, places avec compte `seats.js`) ; à droite, « Lancer » ou « Prêt ! ». Sans ami en ligne, « Lancer la partie » joue sur cet écran (`startLocalGame(true)`) ; avec des amis, chacun clique « Prêt ! » et la partie part après 3 s (`hostStart`). Chaque réglage du chef remet tout le monde « pas prêt ». À la fin d'une partie en ligne : « Prêt ! » sur les résultats, ou « Retour au salon ».
- **Interface hors de `#stage`** (25.0) : `#stage` ne contient que la toile du jeu ; les écrans sont dans `#ui`, à la vraie taille de l'appareil, en `rem`. `resize()` (`render/canvas.js`) règle la taille du texte selon l'écran. Ne jamais remettre de `transform: scale` sur l'interface : c'est ce qui coupait l'accueil sur téléphone. Panneaux : `ui/sheet.js`. Avis courts (hors connexion, invitation d'un ami) : `ui/toast.js`. Vérifier les formats : `python3 tools/formats_test.py`.
- **Hors connexion** : rien ne change tant qu'on joue sur cet écran ; un avis s'affiche à la coupure et quand on tente une action en ligne (`offlineNote`). `sw.js` permet de rouvrir le jeu sans réseau.
- **Tournoi en ligne** : `TOUR` part avec chaque départ (`startMsg`) ; la manche est comptée chez l'hôte (`hostEnd` → `tourRecord`) et le classement cumulé part avec le message `end`.
- **Onglet de l'hôte caché** : `requestAnimationFrame` s'arrête ; un battement dans un worker (`initBackgroundBeat`, `src/game/loop.js`) fait avancer la partie sans dessiner. Un invité muet plus de 0,3 s (onglet caché, réseau coupé) s'arrête chez l'hôte au lieu de courir dans sa dernière direction.
- **Reconnexion** : chaque joueur reçoit un jeton (`token`). Une déconnexion sans `bye` (page fermée, téléphone en veille, réseau coupé) garde la place 2 min ; en partie, un bot joue à sa place. L'invité réessaie seul, et en rouvrant la page (salon gardé 10 min dans `storage.js` : `saveRoom`/`loadRoom`), il retrouve sa place, en pleine partie comprise. L'hôte qui recharge rouvre le même code.
- Limites : l'onglet de l'hôte doit rester visible (un onglet caché est ralenti par le navigateur) ; certains réseaux très fermés (4G de certains opérateurs, réseaux d'entreprise) empêchent la connexion directe et demanderaient un relais TURN.

### Plusieurs joueurs sur un appareil
- Une entrée du salon porte `extra` : les noms des joueurs ajoutés sur cet appareil (`setExtra`, message `extra`). `devicePlayers(l)` = principal + ajoutés ; `humansIn()` compte les joueurs, pas les appareils.
- Au lancement, chaque joueur reçoit `p.slot` (0 = principal). L'invité reçoit `mine` (tous ses indices) et envoie `{t:'in', s, k}` par joueur ; l'hôte route sur `peer` + `slot`.
- Seul sur son appareil : `onlineController()` (tout pilote le même perso). À plusieurs : `localController(k, n)` donne à chacun les commandes de la carte J(k+1) (`settings.devices[k]`).

## Comptes, ligues, administration (`src/account/`, `supabase/`)

- Mise en route (projet Supabase, Google, e-mails, administrateur) : `docs/COMPTES.md`.
- `config.js` : adresse et clé publique du projet (vides = comptes désactivés, le jeu marche sans) ; `TERMS_V`, version des conditions.
- `account.js` : chargement de supabase-js (depuis le CDN, seulement si configuré), connexion, un seul appareil (`claim_session` / `session_state`, vérifié toutes les 30 s et au retour sur la page), fiche, modération (`my_status`), `reportGame`. Les écrans s'abonnent avec `onAccount`.
- `report.js` : en fin de partie (`buildResults`), envoie les faits au serveur (`finish_game`) ; c'est le serveur qui calcule les points, les plafonne et refuse les parties impossibles. Chiffres propres à chaque mode pour les statistiques : table `EXTRA`.
- `seats.js` : même écran, chacun son compte. Code à 6 chiffres (`seat_code`) pris sur le téléphone, tapé sur la place (`seat_join`), qui donne un jeton de place envoyé avec `finish_game` ; `SEATS`, `seatName`, `seatHTML`.
- `ui.js` (fenêtre Compte, conditions, pseudo, avertissements, suspension), `league.js` (page Ligues), `friends.js` (onglet Amis : liste, demandes, présence, invitations), `admin.js` (écran Administration).
- `supabase/1-schema.sql` : toute la base (tables, règles d'accès, fonctions). Relançable sans perte : pour changer une fonction, la modifier ici et relancer le script dans le SQL Editor. `supabase/2-admin.sql` : nommer l'administrateur.
- **Trailer et arrivée** : `src/ui/intro.js` (chargement, trailer, guirlande), `src/trailer/film.js` (le film, déterminé par le temps ; `poster()` fait les images de `img/`), `src/trailer/kit.js` (personnages et décor 3D), `vendor/three.module.min.js` (three.js r170, licence MIT), chargé seulement pour le trailer. Sous test (`navigator.webdriver`), rien de tout cela ne s'affiche sans `?intro`.
- **Musique** : `src/core/music.js` (playlists, lecteur, suit l'écran), `src/ui/musicpanel.js`, `src/core/sfx.js` (sons fabriqués et `sfx.play` pour ceux de `audio/`), `src/game/sounds.js` (sons de partie). `tools/make_audio.py` prépare les MP3.
- `supabase/4-defis.sql` : défis de la semaine (tirés des points déjà comptés) et cadeaux entre amis.
- `supabase/3-saisons.sql` : saisons, coraux, objets, pass, coffres. Le catalogue y est recopié par `node tools/gen_items.mjs` (à relancer après tout changement de `catalog.js`). Côté site : `src/account/season.js` (état `SEA`), `src/ui/season.js` (pages). Une tenue voyage en ligne par une étiquette que l'hôte fait vérifier au serveur (`worn_by`) : personne ne peut en inventer une. Tests : `tools/season_test.py` (base), `tools/season_ui_test.py` (parcours d'un joueur).
- Test : `python3 tools/accounts_test.py` (faux Supabase qui exécute tout sur PostgreSQL avec le vrai script).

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
| `python3 tools/epervier_test.py` | Épervier : toutes les branches atteignables, chutes ramenées au centre, fins de partie, un seul ticket de points |
| `python3 tools/online_test.py [retard]` | partie en ligne hôte + invité dans deux onglets, tous les modes |

Les outils Python demandent Playwright et Chrome ; les outils Node utilisent eslint et acorn.

En jeu : **F3** affiche images/s, temps de calcul et de dessin, graine, état des joueurs et des bots. Toute erreur JavaScript s'affiche dans un bandeau rouge.

## Points, tournoi, arrière-plans (26.0)
- `mode.stats(p)` : trois entiers par joueur, envoyés avec le classement (`rankOf`, `src/game/game.js`). Nouveau mode : ajouter `stats` et sa branche dans `ldm_score` (SQL), son texte dans `LINE` (`report.js`) et `RULES` (`league.js`).
- `TOUR` porte un identifiant (`id`) envoyé avec chaque ticket. `tourRecord` et `ldm_tour` doivent faire le même calcul. Podium animé : `src/ui/podium.js`.
- `mode.noSlide` : la glace ne glisse pas (plus aucun mode : la glisse est revenue au Drapeau en 28.47). Graphe des bots : `neige_dry`. Épervier : un graphe par côté de départ (`epervier_runnerL` / `R`), à cause de la planche (`only` : solide pour certains joueurs seulement).
- `src/maps/backdrops.js` : arrière-plans lointains. `m.orb` : tons de l'orbe (matière du décor : nacre, verre, sève…), voir `drawPearl`.
- **Spectateurs** (`src/ui/watch.js`, `NET.specs` chez l'hôte, `NET.watch` chez le spectateur) : `hello` avec `watch: true`, puis les mêmes `start` / `snap` / `end` que les invités, avec `mine: []`. Partie jouée seulement sur l'écran de l'hôte (`G.net` absent) : `castStart`, `hostTick` et `hostEnd` l'envoient aux seuls spectateurs ; `idle` = l'hôte a quitté. Test : `python3 tools/watch_test.py`.
- **Décors du salon** : `src/ui/scenes.js` (un `back` et un `floor` par carte, dessinés à la taille de l'écran ; `air` : ce qui flotte). Une nouvelle carte doit y avoir sa scène. **Miniatures** : `src/ui/minis.js` (décor + `ACT`, une saynète par mode).
- **Choix de carte** : `src/ui/mappick.js` (cartes fixes, le cadre glisse dessus). Test : `python3 tools/picker_test.py`.

## Ajouts 27.9 à 28.1

- `src/net/rescue.js` : secours quand PeerJS est en panne, par Supabase Realtime (Broadcast) ; même interface que `transport.js`.
- `src/render/plants.js` : palmiers partagés par les cartes et les décors du salon.
- `src/net/relay.js` : liaison de dernier recours par Supabase Broadcast, essayée 4,5 s après la liaison directe ; paquets de 0,1 s, numérotés, redemandés s'ils se perdent. Quota gratuit : 100 messages/s, 2 millions/mois (environ 40 messages/s par invité relayé). Test : `tools/reseau_test.py`.
- `src/maps/nuages.js` : deuxième carte de l'Épervier ; `m.ep` décrit au mode ses sorties et ses poussoirs. `src/account/records.js` : records du Parcours. `src/ui/noel.js` : matin du 25 décembre (`?noel` pour l'aperçu).
- `src/modes/deneige.js` + `src/maps/cour.js` : la Déneigeuse. `calm: true` sur un mode = détente : ni bots (en balade), ni ticket de points ; « Terminer » dans la pause. `deneige-missions.js` : les missions, une à la fois (tout l'état dans `G`) ; `deneige-events.js` : les événements des pauses (`G.ev`) ; `deneige-vie.js` : leur dessin, la carte d'objectif et la bulle ; `src/maps/cour-objets.js` : les dessins des objets. Tests : `tools/neige_test.py` (en ligne), `tools/missions_test.py`, `tools/balade_test.py`.
- Balade : `deneige-missions.js` (ce qu'on cherche), `deneige-porter.js` (ce qu'on porte, `p.bag`, et où ça s'installe, `DROP`), `deneige-events.js` (surprises, dont les renards), `deneige-cible.js` (cible et chance, `G.luck`), `deneige-paliers.js` + `src/maps/cour-poids.js` (grande carte des paliers et ses dessins).
- `src/ui/logo.js` : le titre taillé dans la banquise (`drawLogo`) ; `img/titre.webp`, sur l'écran de chargement, en est tiré par `tools/make_poster.py`.
- `src/game/program.js` : le programme du tournoi (`settings.prog`, une ligne par mode ; `loadRound` charge la manche à jouer dans les réglages, au départ et au salon).
- `src/ui/podium.js` : cérémonie de fin de tournoi, place par place ; `skipPodium()` pour passer.
- **Messages reçus en ligne** : `clientData` passe tout par `safeMsg` (`core/util.js`), sauf les instantanés. Une couleur ou un nombre venu du réseau et mis dans du HTML passe par `safeHue` ou `safeNum`, un texte par `esc`. Vérifié par `tools/attaque_test.py`.
- `src/account/points.js` : même calcul des points que `ldm_score` (SQL), pour les afficher pendant un tournoi ; toute modification va des deux côtés, `tools/points_test.py` les compare. `src/ui/feu.js` : la cheminée (`?feu=demo`), points donnés par `fire_sit()`. `src/ui/replay.js` : historique et films (IndexedDB `ldm-films`, 15 derniers ; l'enregistrement est dans `src/net/session.js`). `src/ui/recap.js` : bilan de fin de saison (`?recap`). `src/net/rescue.js` : liaison de dernier recours.
