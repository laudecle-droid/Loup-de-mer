# À faire (demandes de Clément en attente)

Fiche de passage entre deux discussions. À lire en entier avant de commencer ; la supprimer (ou la vider) quand c'est fait.

## 1. Épervier : refonte complète de la carte en arbre (demande du 23 déc. 2026)
Clément envoie un dessin dans la discussion : **le redemander s'il manque**. Ce qu'il a dit :
- On est **dans les airs, au crépuscule** (garder le ciel actuel, très bien), mais **dans un arbre**.
- **Deux nids**, à gauche et à droite, tenus par des branches : **deux grandes branches** (marqueur jaune sur le dessin) partent du bas vers les nids, à gauche et à droite.
- **Au milieu, tout un réseau de branches** ; **au centre, le tronc**, d'où **sort l'épervier** qui attaque les oiseaux qui veulent rejoindre l'autre nid.
- Décor : arbre, bois, feuillage, bel arrière-plan ; **soigner vraiment le design**. Petits détails bienvenus (une chenille, etc.).
- La fermeture des nids : **une branche** (ou autre chose de naturel), pas les portes/le bloc rayé « industriels » actuels. Garder la règle anti-camping (au bout de 10 s, il faut sortir du nid de départ), mais avec un visuel naturel.
- Plateformes : **n'utiliser que les traits noirs** du dessin, **sur la grille** (oublier l'arrière-plan du dessin). En **haut à gauche**, le trait avec une double flèche verticale = **une plateforme mouvante** (monte et descend).
- **Perles** : elles servent **seulement à aller de tout en bas à tout en haut** (pas en horizontal, pour ne pas trop avantager), placées **vers le milieu**, **pareilles des deux côtés**.
- **Devant les nids, aucune plateforme** (traits rouges = vide) : l'épervier ne peut pas y camper. **S'il y tombe, il réapparaît au milieu** ; **les oiseaux qui tombent sont eux aussi renvoyés au milieu** (flèches vertes du dessin).
- On **ne doit pas aller sous le tronc** : celui qui tombe en bas est téléporté au milieu, donc aucune raison d'y aller.
- Vérifier **toutes les trajectoires de saut** (`tools/gennav.py` puis un contrôle d'accessibilité dans les deux sens, comme pour la 23.5), pas de plateforme inatteignable ni d'impasse, et les **bots** (graphes, sorties par le haut et par le bas).
- **Bug signalé** : avec des bots, **parfois tout le monde est épervier et la partie ne se finit pas**. Trouver la cause (probablement le cas où le dernier oiseau est pris pendant le compte à rebours d'une manche, ou une manche qui se relance sans oiseau) et le corriger ; ajouter un test.

## 2. Points de ligue
- Clément dit qu'**une partie gagnée doit rapporter des points, bonus de victoire compris** : vérifier qu'une victoire en local (sur cet écran) et en ligne rapporte bien (penser à lui rappeler de recoller `supabase/1-schema.sql`, sans quoi aucune partie ne compte).
- **Relever encore le plafond du jour** (« ça va vite ») : par exemple 2000 par jour, dont 800 en parties non vérifiées. Dans `1-schema.sql`, monter `v` (migration unique) comme pour la v2.

## 3. Ensuite
- Dire à Clément tout ce qu'on pense du mode Épervier et lui poser des questions au fur et à mesure (idées, doutes).
