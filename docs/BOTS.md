# Les bots : comment ils décident, comment ils ont appris

Même vitesse et même saut que les joueurs, à tous les niveaux : un bot fort décide mieux et plus tôt, il ne court pas plus vite.

- **Se déplacer** : `src/bots/nav-data.js`, un graphe par carte (surfaces, sauts essayés avec la vraie physique), fait par `tools/gennav.py`.
- **Choisir un but** : `botGoal()` dans `src/bots/bots.js`, mode par mode. Les réglages de chaque niveau sont dans `BOT_LVL` et `src/bots/brain.js`.
- **Fuir au Loup** (Avancé, Impossible ; Épave et Favelas) : une table apprise, `src/bots/tables/*.json`, lue par `src/bots/pursuit.js`.

## À vue : poursuite et fuite (`src/bots/chase.js`)
Toutes les `hT` secondes (Intermédiaire .7, Avancé .28, Impossible .08), le bot simule 7 ou 8 gestes avec `dynSim` (la vraie physique) face à la trajectoire prévue de l'autre, au sol comme en l'air. Un seul bot réfléchit par image (`G.lookT`) : pas d'à-coup sur téléphone.
`hu` : poursuite (Loup, Drapeau, Épervier, Zone). `ev` : fuite (Loup, porteur du Drapeau, oiseaux de l'Épervier).
Mesures du 25 décembre au soir, Impossible 28.22 contre Impossible 28.21 : Loup, prise en 13,8 s au lieu de 25,7 (90 poursuites, trois cartes) ; Drapeau, 14,4 et 14,9 s de port contre 9,0 et 6,6 ; coût moyen par image 0,6 à 1,1 ms.

Le carré du Château et l'étoile de la Neige sont un chemin à part (`wheel-data.js`, fait par `tools/genwheel.py`, à relancer après `gennav.py`) : `wheelRoute` compare ce chemin à celui du graphe, `takeWheel` va au point de départ et attend la bonne face. Pour la fuite, `escapeMove` y donne quand même une valeur à l'atterrissage (`vW` : le temps qu'il faut à l'autre pour y sauter), le porteur y tient l'équilibre côté chez lui (`wheelHome`), et le poursuivant va d'abord à l'endroit d'où l'on saute (`rideFor`).

## La table de fuite
`tools/bots/tables.mjs` découpe la carte en cases, puis `fuite.c` calcule par récompense (itération de valeur) toutes les poursuites : le poursuivant gagne à attraper vite, la proie à durer, et chacun fait 40 % ou 2 % d'erreurs. Une minute de calcul. À relancer après une carte ou une physique modifiée. `vz` ajoute des erreurs d'appréciation (Avancé : 6 ; Impossible : 0).

## Mesures (25 décembre 2026, version 28.21)
`node tools/bots/echelle.mjs 45` : temps moyen avant d'être pris au Loup face à un poursuivant Impossible, et victoires du chat face à une souris Impossible.

| Niveau | Loup, la proie tient | Parcours, le chat gagne | Avant (Parcours) |
|---|---|---|---|
| Débutant | 13,5 s | 16 % | 87 % |
| Intermédiaire | 13,4 s | 18 % | 12 % |
| Avancé | 19,2 s | 47 % | 4 % |
| Impossible | 24,7 s | 100 % | 4 % |

## Essayé et abandonné
- Régler une trentaine de paramètres par sélection (entropie croisée) au Loup : aucun gain sur des parties jamais vues.
- La table pour le poursuivant : il tend des embuscades et attrape moins vite que la poursuite directe.
- La table sur la Neige (eau, glace) et au Drapeau : pas de gain mesurable.
- Une table pour la souris du Parcours, avec le levier et la perle comme buts : elle se fait prendre plus vite.

## Épervier : l'heure et la bande (28.27)
`botGoal` donne à chaque oiseau `bot.rush` : 0 (rien ne presse), 1 (il fonce, en esquivant), 2 (tout ou rien : ni esquive ni détour). Il compare le temps restant au temps de trajet (`epNeed`, sur le graphe) : `eC`, `eS` dans `brain.js`. Relu toutes les 0,2 s même en pleine esquive : avant, un oiseau pouvait esquiver sur place jusqu'au bout du temps.
En bande : si l'épervier suit quelqu'un d'autre et qu'il est à plus de `eP` unités, on passe ; celui qu'il suit l'emmène 4,5 s au plus (`eL2`) ; deux oiseaux qui tournent en rond depuis `eW` secondes s'élancent ensemble (`G.epGo`).
Mesures : `node tools/bots/epervier.mjs N` (arrivés, touchés, trop tard). Points moyens de chaque mode : `node tools/bots/points.mjs N`.

## Déneigeuse
`snowGoal` (`src/bots/bots.js`) : la cour est découpée en bandes de 1,7 case ; le bot prend celle qui rapporte le plus de kilos par seconde (trajet compris), délaisse celles dont un autre s'occupe, va au bout le plus proche et la remonte. Les endroits où il n'est pas allé depuis un moment l'attirent de plus en plus (`PULL`), sinon il restait au sol : environ 45 % du temps au sol, 12 % sur le toit. Il ne lance de boule de neige que pour rendre celle qu'il a reçue. Le niveau ne change que la justesse de ce choix. Un bot ne ramasse ni objet perdu ni pièce de mission. Mesure : environ 680 kg par minute (Débutant) à 790 (Impossible), seul dans la cour.

## Drapeau
Un bot qui vient de voler le drapeau repart de zéro (son plan de poursuite est oublié) et, tant qu'on le touche, file chez lui sans chercher d'esquive : elles se valent toutes, et avant tout le monde s'entassait dans un coin.
