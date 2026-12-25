# Les bots : comment ils décident, comment ils ont appris

Même vitesse et même saut que les joueurs, à tous les niveaux : un bot fort décide mieux et plus tôt, il ne court pas plus vite.

- **Se déplacer** : `src/bots/nav-data.js`, un graphe par carte (surfaces, sauts essayés avec la vraie physique), fait par `tools/gennav.py`.
- **Choisir un but** : `botGoal()` dans `src/bots/bots.js`, mode par mode. Les réglages de chaque niveau sont dans `BOT_LVL` et `src/bots/brain.js`.
- **Fuir au Loup** (Avancé, Impossible ; Épave et Favelas) : une table apprise, `src/bots/tables/*.json`, lue par `src/bots/pursuit.js`.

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
