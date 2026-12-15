# Historique des versions

## 19.0 — Refonte de la base (décembre 2026)
- Code découpé en ~50 modules ES (`src/`), sans étape de compilation ; imports vérifiés automatiquement.
- Entrées unifiées : clavier, **manettes** (A pour rejoindre, Start pour lancer/pause) et **écran tactile** ; choix de l'appareil sur la carte de chaque joueur.
- Registres des modes et des cartes : le menu se construit tout seul ; un mode ou une carte = un fichier.
- Affichage interpolé entre les pas de simulation (fluide sur écrans 75/120/144 Hz) ; calques recadrés sur la partie visible ; mémoire des calques limitée (téléphones).
- Hasard de partie à graine (préparation du jeu en ligne).
- Sauvegarde locale versionnée : réglages retenus, statistiques et historique des parties.
- F3 : panneau de débogage ; bandeau en cas d'erreur ; invitation à tourner le téléphone.
- Outils : test de fumée de tous les modes, banc des bots, lint, générateur des graphes des bots.
- Correctif : au Dropper, le flottement des joueurs arrivés suit le temps de la partie (et non l’horloge d’affichage).

## 18.4
- Plus aucun boost dans aucun mode (sensibilité sans effet sur la vitesse, Zone à vitesse normale, plus de rebond ni de projection).

## 18.3
- Niveau de bots Impossible ; bots qui descendent des plateformes mobiles ; 4e joueur du Drapeau débloqué.

## 18.0 – 18.2
- Bots (Débutant, Intermédiaire, Avancé) : graphes de navigation, sauts simulés, tactiques par mode.

## 17 et avant
- Modes Loup, Épervier, Drapeau, Parcours, Zone, Dropper ; tournoi ; sensibilité réglable ; écran partagé au Dropper.
