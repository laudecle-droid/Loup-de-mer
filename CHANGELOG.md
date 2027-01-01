# Historique des versions

## 28.59 — Bonne adresse de contact
- **Page de confidentialité** : l'adresse de contact est corrigée.

## 28.58 — Prêt à être partagé
- **Aperçu du lien** : quand on envoie l'adresse du jeu (WhatsApp, Instagram, Discord…), une image, un titre et une phrase s'affichent (`img/partage.jpg`, balises `og:` dans `index.html`).
- **Ouvert depuis Instagram ou TikTok** : ces applis gardent le jeu dans leur petit navigateur, où l'écran ne tourne souvent pas et où Google refuse la connexion. Le jeu propose maintenant d'ouvrir Safari ou Chrome.
- **Téléphone debout** : la partie (hors ligne) attend qu'on ait tourné l'appareil au lieu de commencer sans nous, et un mot rappelle d'enlever le verrouillage de la rotation.

## 28.57 — Page de confidentialité
- **Tes données** : une page dit simplement ce que le jeu garde, pourquoi, combien de temps, et comment tout effacer, avec une adresse de contact (`confidentialite.html`). Lien dans Paramètres, à l'inscription et dans les conditions. À tenir à jour si le jeu enregistre autre chose (pubs, achats…).

## 28.56 — Épervier : les oiseaux se lancent ; tournoi : on choisit la carte
- **Bots, Épervier (Les Nuages et Le Grand Arbre)** : face à un joueur épervier qui garde le passage, les oiseaux sautillaient sur place (surtout à droite et près du tronc) jusqu'aux dernières secondes. Leur départ groupé n'arrivait jamais : son chrono était remis à zéro à chaque petit élan. Mesure : `tools/bots/attente.mjs` (dans la jungle, près du tronc : 24 s d'attente par minute avant, presque 0 après).
- **Tournoi** : entre deux manches, toucher un mode qui a plusieurs cartes ouvre une fenêtre avec leurs images. La carte choisie reste affichée, avec « Changer ».

## 28.55 — Les repères, seulement en jeu
- **Au doigt** : les repères restaient affichés sur l'accueil après une partie. Ils n'apparaissent plus que pendant le jeu : ni au salon, ni en pause, ni sur l'écran de fin.

## 28.54 — Repères au doigt pour tout le monde
- **Au doigt** : les repères en bas de l'écran sont affichés par défaut, avec des traits plus nets. On peut les masquer dans Paramètres ; qui les avait déjà masqués les garde masqués.
- **Au doigt** : plus de trou au milieu. Entre 46 et 56 % de la largeur, le doigt ne faisait rien ; la zone « droite » et la zone « saut » se touchent maintenant, juste au repère.
- **L'Épave** : lumière adoucie. Le haut de la carte était presque blanc : le drapeau, les mâts et les joueurs s'y perdaient. Le drapeau a un contour sombre.

## 28.53 — Un saut entier tout en haut de la Neige et du Château
- **La Neige, Le Château** : depuis les plus hautes plateformes, on ne se cogne plus au plafond (112 px de saut au lieu de 72). La bande derrière les scores est ouverte (`sky`), aucune plateforme n'a bougé, et le décor s'y prolonge sans coupure de couleur.

## 28.52 — Favelas : des billes de verre et un ciel plus haut
- **Les Favelas** : les perles deviennent des billes de verre à rubans verts, jaunes et bleus. Celle du grenier est à mi-hauteur entre le plancher et le toit, sans rien toucher (`h`, la hauteur d'une perle, se règle par carte).
- **Les Favelas** : tout le quartier descend d'une case (prise sur la plage) : depuis la plateforme la plus haute, on saute enfin entièrement (112 px au lieu de 32).
- **Bots, au Loup** : celui qui n'a pas été loup depuis longtemps attire de plus en plus le loup. Et une proie immobile est crue immobile : le loup la croyait prête à courir dans le vide et sautait sans fin sous sa plateforme. Seul contre un joueur perché tout en haut : 5 s environ au lieu de 20. Mesure : `tools/bots/perche.mjs`.
- **Épervier** : tout attraper en quelques secondes compte dans la ligue (« partie trop courte » avant). Et si tout le monde est pris dès la première manche, c'est l'épervier qui gagne.
- **Au doigt** : Paramètres → « Repères au doigt » affiche deux petits T renversés tout en bas de l'écran, aux limites entre gauche, droite et saut. Masqués par défaut ; le choix ne vaut que pour cet appareil.
- **Paramètres** : chaque titre est de nouveau en face de son réglage.
- À passer dans Supabase : `supabase/1-schema.sql`.

## 28.51 — Des tournois ouverts, d'un mode à l'autre
- **Tournoi** : plus de nombre de manches à fixer. À la fin de chaque manche, « On continue avec… » : on touche un mode et on enchaîne. Les points s'additionnent d'un mode à l'autre (avec l'équilibre entre les modes de la ligue), et « Terminer le tournoi » mène au podium quand on veut. Tous les modes y ont droit : la Déneigeuse en course, le Parcours à deux.
- **Podium** : « Détail des manches » montre les points de chacun, manche par manche. Le bonus de ligue tombe à ce moment-là, dès trois manches (`close_tour`).
- **Zone** : les sauts sur la tête rapportent 2 points pour les 3 premiers, 1 pour les 3 suivants, puis 0,5 (au lieu de 3 à chaque fois). Le vainqueur gagne autant qu'au Loup.
- À passer dans Supabase : `supabase/1-schema.sql`.

## 28.50 — Les bots ne restent plus sous toi, des sauts à la mesure d'un joueur
- **Bots, au Château** : le haut à droite ne s'atteint que par le carré qui tourne, et ils ne le savaient pas : ils sautaient sur place en dessous. `tools/genwheel.py` calcule d'où l'on saute sur le carré (et sur l'étoile de la Neige) et où il mène ; ils s'en servent comme d'un chemin. Un joueur immobile là-haut est rejoint en 4 à 8 s, au lieu de jamais.
- **Bots, partout** : quand le vrai chemin est long, ils le suivent au lieu de sauter à la verticale sous leur proie.
- **Le Château** : les deux petites plateformes de la 28.48 gênaient (fente trop étroite, plafond au-dessus de la tête). À la place, le crochet et la longue plateforme de gauche sont un peu plus longs, avec un vrai passage d'une case entre les deux.
- **La Neige** : retirées, les marches sous le couloir du canon et sous le sommet, où l'on se cognait. Le rebord de gauche fait un escalier vers le couloir, et la petite pente au-dessus de la courbe descend un peu plus : on y saute en sortant de la glace.
- Deux tests de plus : `haut_test.py` (rejoindre un joueur immobile partout) et `sauts_test.py` (les sauts importants, sans précision).

## 28.49 — Balade entre amis : le total du groupe
- **Déneigeuse** : à la fin d'une balade à plusieurs, seul le total de neige du groupe s'affiche, sans classement ni podium. La course garde les siens.

## 28.48 — Balade et course bien séparées, Château rééquilibré
- **Le Château** : deux petites plateformes en haut à gauche, la zone la plus faible (9 % des points, maintenant 22 % ; 120 parties entre bots Avancé). Le bas, le haut à droite et le carré tournant n'ont pas bougé.
- **Course** (1, 2 ou 3 minutes, avec des bots ou des joueurs) : ramasser le plus de neige, et rien d'autre. Les grandes cartes de paliers (en kilos) s'y affichaient par erreur : elles ne viennent plus qu'en balade, comme les missions, les événements et les objets. Le compteur du haut n'additionne plus la neige de tout le monde.
- **Textes** : le mode, ses règles et ses réglages disent « Balade » ou « Course » et n'expliquent que ce qui existe dans celle choisie.

## 28.47 — Défis du jour, et la glisse revient au Drapeau
- **Défis du jour** : trois petits défis qui changent chaque nuit (10, 15 et 15 points de ligue), et un corail si les trois sont réussis. Dans le Pass, au-dessus de ceux de la semaine ; le salon les annonce et ils se remplissent en fin de partie. À passer dans Supabase : `supabase/4-defis.sql` (tant que ce n'est pas fait, ils ne s'affichent pas).
- **La Neige, au Drapeau** : la courbe de glace glisse de nouveau (le porteur comme le poursuivant peuvent s'en servir).
- **La Neige** : la marche posée en 28.46 entre la courbe et le bonhomme bloquait le saut du sapin et cachait un faux passage. Elle est partie ; une autre, plus haut, mène de la courbe et du bois du haut jusqu'au sommet. Points par zone, à 4 bots Avancé : 24, 23, 24 et 30 %.
- **Bots** : ils savent monter sur le carré du Château et sur l'étoile de la Neige, s'y tenir avec le drapeau, et y rejoindre le porteur. Avant, ils y voyaient un vide et n'y allaient jamais.

## 28.46 — La Neige rééquilibrée au Drapeau
- **La Neige** : les deux zones du haut prenaient 38 % des points, elles en prennent maintenant 47 % (80 parties entre bots Avancé, 4 joueurs : 23, 23, 24 et 29 %). Le toit du château est d'un seul tenant, avec une marche au-dessus ; une marche entre la courbe et le bonhomme ; une corniche en haut à droite ; et les deux plateformes sous la courbe sont un peu plus courtes. La courbe de glace et le drapeau n'ont pas bougé.
- **Bots** : à l'Épervier, un chasseur pouvait rester plusieurs secondes à pousser un mur sous un joueur qui sautait juste au-dessus. Il renonce maintenant tout de suite et prend un vrai chemin (temps bloqué : de 3 % à moins de 1 %).

## 28.45 — Drapeau plus fluide, sapin de la Neige
- **Bots** : au Drapeau, leur réflexion prenait jusqu'à 50 ms par image sur un téléphone. Une trajectoire qui ne peut plus gagner n'est plus calculée jusqu'au bout (mêmes choix, vérifiés un à un), et le temps de réflexion est plafonné à chaque image.
- **La Neige** : on ne bute plus sur le petit sapin en montant la rampe à pied. Retomber dessus fait toujours rebondir.
- **Coin du feu** : des points toutes les 1 à 2 minutes au lieu de 3 à 7 (toujours 120 par jour au plus). À passer dans Supabase : `supabase/4-defis.sql`.

## 28.44 — Plus fluide sur téléphone
- **Qualité automatique** : si l'appareil ne suit pas, l'image de jeu est calculée un peu moins fine et reste fluide (tous les modes). Si baisser n'aide pas, on remet comme avant.
- **Déneigeuse allégée** : halos lumineux calculés une fois par couleur, neige calculée une fois par image et seulement si elle se voit, tempête et aurore bien moins coûteuses.
- **Tempête** : un balancement lent à la place du tremblement rapide, qui ressemblait à des à-coups.
- **Images des cartes** plus légères en mémoire.

## 28.43 — Casier plus lisible, renard et objets rares
- **Objets presque introuvables** (couronne, étoile) : un peu moins rares, et la chance monte tant qu'on n'en a pas vu passer, d'une balade à l'autre.
- **Casier** : les tenues préenregistrées sont deux fois plus grandes, sur deux lignes, avec une croix plus facile à toucher.
- **Renard voleur** : un peu plus rapide (90 % de la vitesse d'un joueur au lieu de 84 %), toujours rattrapable.

## 28.42 — Bots : plus coincés dans le grenier des Favelas
- **Favelas** : les bots les plus forts se réfugiaient dans le triangle sous le toit de gauche et y restaient jusqu'à 55 s. C'est un cul-de-sac (`m.nooks`) : ils en ressortent au bout d'une à deux secondes et n'y retournent pas tout de suite. Ni leur vitesse ni leurs sauts ne changent.

## 28.41 — Même version pour tous dans un salon
- **Entrer dans un salon** : si les versions diffèrent, une fenêtre dit qui doit recharger. En retard ? « Recharger et rejoindre » met à jour et ramène dans le salon. Si c'est l'ami, on peut réessayer, et un message lui propose de recharger (son salon se rouvre avec le même code). Avant, une simple phrase disait à l'invité de recharger, même quand le retard venait de l'hôte.

## 28.40 — Toujours sur la dernière version
- **Mise à jour** : tant que le joueur n'a pas la dernière version, une barre le dit sur tous les menus, avec un bouton « Recharger » (jamais pendant une partie). Dans les Paramètres : la version, et un bouton pour vérifier. À l'accueil, le jeu se recharge toujours de lui-même.
- **Déneigeuse** : les cadeaux au pied du sapin sont posés sur la neige et descendent avec elle ; à ×2, la cible reste sous la neige et on n'y joue plus.

## 28.39 — Un menu prêt dès l'arrivée
- **Corrigé : l'image de la carte manquait dans « La partie »**, sur téléphone. Elle se dessine maintenant à l'ouverture du panneau, et ne peut plus être effacée par un téléphone à court de mémoire.
- **Écran de chargement** : il prépare toutes les images des cartes, les polices, le compte et la tenue avant de laisser entrer, avec une barre qui avance pour de vrai. Au plus 5 s d'attente pour le réseau, 10 s en tout.

## 28.38 — Déneigeuse : une vraie fin d'histoire
- **La balade reste infinie, avec une fin dedans** : quand les vingt objets du carnet sont retrouvés, toute la cour se rejoint autour du sapin, la neige s'arrête et le jour se lève. Une seule fois ; ensuite la balade continue, et la scène se revoit depuis le carnet.
- **Nuit réussie** : les neuf missions faites, un feu d'artifice, une grande carte et 100 kg. Puis une nouvelle nuit commence.

## 28.37 — Menus au doigt, vent, cerf-volant et oiseau
- **Corrigé : les listes ne défilaient plus au doigt après une partie** (fin de balade, carnet, menus). Les zones invisibles du jeu restaient actives hors du jeu.
- **Carnet** : un bouton dans la pause, et tout de suite visible en fin de balade.
- **Points** : on dit toujours de quoi (« +1 point de ligue »).
- **Tempête** : un vrai bruit de vent, une légère vibration, et un peu de résistance en l'air quand on va contre lui (14 % au plus). Le vent ne pousse jamais.
- **Cerf-volant** : il se promène 12 s au-dessus du joueur, puis se prend dans l'arbre, et la mission commence.
- **Oiseau** : il attend qu'on le rejoigne, marche devant, et s'arrête si on traîne.
- **Renards** : ils plongent dans la neige au lieu de disparaître d'un coup.

## 28.36 — Déneigeuse : prendre et rapporter, le renard à poursuivre, la cible et les paliers
- **Prendre et rapporter** : ampoules, affaires du bonhomme, graines, lettres, cadeaux, fusibles et chat suivent le joueur à la file, puis s'installent un par un au bon endroit. Les cadeaux restent au pied du sapin. Ce que portait un joueur parti retourne sous la neige.
- **Coupure** : un générateur contre la maison, cinq fusibles rapportés un seul à la fois ; il tousse, puis tout se rallume.
- **Renards** : ils tournent autour du joueur pendant 13 s. Celui qui vole une pelle la garde : il faut le rattraper, ou lui lancer une boule de neige (+15 kg). Ils sautent, personne n'est poussé.
- **Cible** en balade : petite, sur la façade. Un plein centre donne +0,1 de chance (×2 au plus, commune à tous, remise à 1 à chaque balade) : les objets à 3 et 5 points deviennent plus fréquents. Aucun point.
- **Paliers** : une grande carte félicite le joueur, avec le dessin de l'équivalent. Trois paliers de plus : rhinocéros (1,8 t), tyrannosaure (8 t), locomotive (80 t).
- **Boule de neige chargée** : on garde le bouton appuyé (une seconde pour la force entière) et on relâche. Un petit coup sec lance comme avant.
- **Neige naturelle** : un motif qui ne se répète plus, moins épais sous la cabane, le sapin, l'auvent et la voiture, plus haut à découvert et contre les murs ; les deux pans du toit se rejoignent en crête arrondie.
- **Mission et chance** restent à l'intérieur du cadre du casier. Bonhomme : ses deux boutons se voient sous l'écharpe.

## 28.35 — Déneigeuse, dernière étape : objets exclusifs, corail et fève
- **Six objets exclusifs**, chacun à sa condition, visible dans le carnet avec sa progression : Traînée de givre (10 t en balade), Écharpe au vent (10 missions), Lanterne de la cour (2 pannes réparées), Bonnet du yéti (10 objets différents), Pelle dorée (15), Couronne des rois (la fève).
- **La fève** : du 6 au 10 janvier, cachée une fois dans la neige.
- **Corail** : très rare, un par jour au plus, tiré par la base.
- **Base** : à relancer, une étape (`3-saisons.sql` et `4-defis.sql`). Sans elle, les points de la balade continuent comme avant, sans les objets. Kilos, missions et trouvailles sont bornés par le temps mesuré par le serveur.

## 28.34 — Déneigeuse : de grands événements, la fin de balade et le carnet
- **Quatre événements de plus** (onze en tout) : le yéti passe derrière la maison, chaque pas secoue la cour et il perd un objet rare ; une boule géante avale la neige, fige ceux qu'elle touche et éclate contre le muret ; douze étoiles filantes à ramasser (15 kg chacune) ; huit bonshommes surgissent, à faire éclater à la pelle ou à la boule de neige (12 kg chacun).
- **Tempête** : 45 s au lieu de 16, et la neige peut monter plus de deux fois plus haut. **Toit** : il gronde, puis tombe en trois paquets. **Chasse-neige** et **renards** (trois à la file) plus visibles. Les gros tas se tassent doucement ensuite.
- **Missions** : deux minutes sans avancer, et elle s'efface, laisse passer un événement, puis revient.
- **Fin de balade** : kilos de la session, missions, objets trouvés avec leurs points, et ceux qui sont nouveaux.
- **Carnet** : les vingt objets perdus, gardés sur l'appareil. Il s'ouvre depuis les réglages de la Déneigeuse et la fin d'une balade, jamais en jouant.

## 28.33 — Boutique réparée
- Les articles Hadale (Loup de givre doré, Couronne en diamant, Renne d'or) étaient écrasés sur le pack depuis la 28.28 : la fenêtre « À la une » de l'accueil portait le même nom de style que leur rangée. `season_ui_test` vérifie maintenant qu'aucun article ne se superpose.

## 28.32 — Déneigeuse : les trouvailles en grand
- Ce qu'on trouve sous la neige s'affiche en grand au milieu de l'écran : 4,5 s pour un objet perdu, avec ses points, 2,6 s pour une pièce de mission, avec le compte. Chacun ne voit que les siennes. L'annonce de la mission reste petite, en haut à gauche.

## 28.31 — Boules de neige : riposte
- Un bot touché dans le dos se retourne pour rendre la boule.
- En ligne, une boule lancée pendant un à-coup de la connexion n'est plus perdue.

## 28.30 — Boules de neige
- **Déneigeuse, boules de neige** : un bouton rond sous le pouce droit (flèche du bas ou S au clavier, X à la manette). La boule part droit devant ; touché, on est figé 0,45 s, sans être poussé, puis tranquille 2,6 s. Un bot ne commence jamais, mais il rend la boule. Aucun point à la clé.
- **Déneigeuse, bots** : ils ne savaient pas monter sur les toits (leur plan de la cour n'avait aucun saut qui y mène). Ils font maintenant toute la cour : sol, voiture, cabane, façade, abri à bois et toit de la maison.
- **Balade** : sans bots. Ils ne viennent que contre la montre (1, 2 ou 3 minutes).
- **Ligues** : le calcul des points d'un tournoi est expliqué étape par étape, avec un exemple.

## 28.29 — Des bots à la pelle, et des rôles équilibrés
- **Déneigeuse, bots** (quatre niveaux) : ils cherchent la bande de neige qui rapporte le plus et se partagent la cour. Même pelle, même vitesse que tout le monde ; missions et objets perdus restent aux joueurs. On arrive toujours sans bot : le + de l'accueil en ajoute. Contre eux, les points de place comptent selon leur niveau.
- **Drapeau, bots** : celui qui vole le drapeau oublie sa poursuite et file chez lui. Avant, il restait au contact des autres et tout le monde s'entassait dans un coin (dans l'eau de Neige, jusqu'à la fin de la partie).
- **Épervier** : l'épervier du début gagnait trois à cinq fois plus qu'un oiseau. Prise 3 → 2 points, « tout le monde pris » 10 → 4 au plus ; l'oiseau gagne jusqu'à 5 points selon sa place, et chaque nid n'ajoute plus que 0,25 au lieu de 0,5.
- **Parcours** : le chat qui attrape la souris a 6 points au moins ; battu, il a jusqu'à 4 points selon la durée. La souris prise a 4 points au plus.
- **Accueil** : ton personnage à la place de la main, et des boutons ronds en bas de l'écran.
- Mesures : `tools/bots/roles.mjs`.

## 28.28 — Un accueil pensé pour chaque écran
- **Téléphone à l'horizontale** : barre du bas, « Modifier la partie », « Lancer la partie », joueurs et bots nettement plus grands (au moins 44 px sous le pouce, textes de 11,5 px au moins), et plus rien de collé au bord. Mesuré sur onze formats, du petit iPhone au grand écran.
- **« À la une »** : une fenêtre illustrée où six nouveautés défilent toutes les six secondes. On glisse pour changer, on touche pour en savoir plus ; « Jouer » choisit le mode et la carte, « Voir » ouvre l'écran concerné. À quatre joueurs et plus, elle se fait petite pour ne cacher personne.
- **Téléphone debout** : la une prend toute la largeur ; elle s'abaisse sur un petit écran.

## 28.27 — Épervier : des bots qui regardent l'heure, et des points équilibrés
- **Bots, oiseaux** : ils savent combien de temps il leur faut pour rejoindre le nid et foncent avant qu'il ne soit trop tard. Face à un épervier qui campe devant l'arrivée, les bots Impossible perdaient 71 à 93 % du temps au chrono ; désormais presque aucun, et 86 à 98 % arrivent.
- **Bots, en bande** (Avancé et Impossible) : l'un attire l'épervier pendant que les autres passent, et s'ils tournent en rond, ils s'élancent ensemble. Les éperviers gardent l'arrivée dans les dernières secondes.
- **Points de l'Épervier** : chaque prise compte (3 points) pour tous les éperviers, même attrapés en route ; le premier nid vaut 2,5 points.
- **Équilibre** : chaque mode rapporte à peu près autant par minute de jeu. Zone × 0,7, Dropper × 0,4, Drapeau : score ÷ 4 au lieu de ÷ 2, mais sans le × 0,4.
- **Déneigeuse chronométrée** : une, deux ou trois minutes, avec un record pour chacune. Elle compte comme un vrai mode : 5 points pour une partie finie, 5 par tonne, jusqu'à 6 selon la place.
- **Missions** : chacune rapporte 3 points de ligue en plus des 40 kg. La première arrive plus tôt, et une partie ne commence jamais pareil (mission, surprise ou grand moment, jamais la dernière mission faite).
- **Kilos gardés** : tous les kilos pelletés sur l'appareil, balades et parties chronométrées, s'additionnent. La balade repart de ce total.
- **Déneigeuse à plusieurs** : la neige tombe plus vite à chaque joueur de plus.

## 28.26 — Déneigeuse : la nuit s'anime
- **Un rythme calme** : une mission, une pause, une surprise, une pause… jamais deux choses en même temps. La même carte, en haut, dit ce qui arrive.
- **Surprises** : le toit se décharge, le chasse-neige repousse la neige dans la cour, un renard emprunte une pelle deux secondes (on peut sauter par-dessus).
- **Grands moments** : la tempête, la **coupure de courant** (à la lanterne, quatre fusibles à retrouver), l'aurore (chaque kilo compte double), le Père Noël qui perd cinq cadeaux. Les quatre passent avant qu'un seul revienne.
- **Nouvelle mission** : suivre les traces d'un oiseau jusqu'à un cadeau.
- **On cherche soi-même** : plus de flèche ni de bulle. L'annonce est petite, en haut à gauche, avec le compte (« 2/5 »). Les objets cherchés dépassent un peu de la neige ; il y en a plus par mission (jusqu'à cinq).
- **Objets perdus** : de temps en temps, un des vingt objets dessinés se cache dans la neige et vaut de 1 à 5 points selon sa rareté.
- **Points de ligue** : un pour cent de ce qu'on pellette (100 kg = 1 point), 120 par jour au plus, comptés par le serveur (à appliquer dans la base : `snow_dig`).
- **Balade** : seul, la cour, les missions faites et les kilos sont gardés d'une visite à l'autre, sur l'appareil.
- **Trois minutes** : contre la montre, seul avec son record, ou à plusieurs. Se choisit dans « La partie », à « Façon ».

## 28.25 — Déneigeuse : une mission à la fois, un objectif clair
- **Plus de carnet ni d'objets au hasard** : sous la neige, il n'y a plus que ce que la mission demande, et un seul objet à la fois.
- **Objectif toujours affiché** : une grande carte annonce la mission (« Habille le bonhomme de neige · Trouve sa carotte »), puis reste en petit en haut. Une bulle montre l'objet cherché à l'endroit exact ; hors de l'écran, la même image au bord indique le côté.
- **Des pauses** : 50 à 70 s de pelle tranquille entre deux missions. Une mission réussie offre 40 kg.
- **Nouvelle mission** : décrocher le cerf-volant coincé dans le grand arbre (huit missions en tout).
- **Neige** : elle monte deux fois plus vite.
- **Cour** : un grand tas de bûches irrégulières, calées les unes contre les autres ; un bonhomme de neige souriant, qui salue.

## 28.24 — Déneigeuse : ce qui se cache sous la neige
- **Objets cachés** : vingt objets dessinés à la main, du gros bouton à l'étoile tombée du ciel. Un éclat blanc trahit leur place ; chacun entre dans le **carnet**, gardé sur l'appareil (Pause, ou l'écran de fin).
- **Sept missions**, une à la fois : rallumer le sapin, habiller le bonhomme de neige, retrouver les graines des oiseaux, poster la lettre au Père Noël, dégager la voiture, dégager l'entrée du voisin, aller chercher le chat sur le toit. Lueurs et flèches dorées montrent où aller ; un cadeau récompense chaque mission. Quand tout est fait, une nouvelle nuit commence.
- **Sons** : chaque trouvaille joue la note suivante de « Vive le vent », une mission finie joue « Mon beau sapin ».
- **Cour** : abri à bois refait et entier, trottoir et muret d'un seul tenant, avant-toit habillé jusqu'à la façade. La neige monte un peu plus vite (+20 %).

## 28.23 — La Déneigeuse, mode exclusif de Noël (première partie)
- **Nouveau mode** : une cour sous la neige (rue, voiture, cabane dans l'arbre, sapin, maison, abri à bois). La pelle ramasse toute seule en marchant, la neige retombe sans arrêt, chaque kilo compte, avec des paliers du bonhomme de neige à la baleine. De 1 à 6 joueurs, sur le même écran ou en ligne.
- **Pour se détendre** : sans temps, sans bots, sans tournoi, et pas encore de points de ligue. Pause puis « Terminer » mène au bilan.
- À venir : objets cachés, missions, lumières à rallumer, événements, boules de neige.

## 28.22 — Des bots qui réfléchissent en plein saut
- **Bots** : plusieurs fois par seconde, au sol comme en l'air, un bot essaie en pensée ses trajectoires avec la vraie physique et garde la meilleure. Avant, un saut lancé n'était plus jamais corrigé. Au Loup, Impossible attrape sa proie en 14 s au lieu de 26 ; au Drapeau, il porte le drapeau deux fois plus longtemps que ses adversaires.
- **Niveaux** : Intermédiaire regarde peu, Avancé souvent, Impossible presque tout le temps. Débutant ne change pas. Même vitesse et même saut pour tous.

## 28.21 — Des bots redoutables, et « À la une »
- **À la une** : en haut à droite du salon, une vignette illustrée montre la dernière nouveauté ; on la touche pour voir les précédentes. Un point rouge signale ce qu'on n'a pas encore lu.
- **Bots, Loup** : Avancé et Impossible ont appris à fuir (Épave, Favelas). Face au meilleur poursuivant, Impossible tient 25 s au lieu de 19.
- **Bots, Parcours** : le chat Impossible se coinçait et perdait presque toujours, alors que le Débutant gagnait. Les niveaux sont dans l'ordre : 16, 18, 47 puis 100 % de victoires face à une souris Impossible.
- **Rejoindre** : un lien d'invitation ouvre l'écran Amis, où l'on voit la connexion avancer ; chez l'hôte, le salon s'affiche dès qu'un ami entre.
- **Points du Loup** : une touche vaut 2 points au lieu de 3, et rester loup plus longtemps que sa part (durée ÷ joueurs) coûte des points, de plus en plus vite. Le dernier au classement ne peut plus marquer le plus.
- **Salon** : les personnages sont un peu plus bas, les noms montent pendant les danses et ne sont plus cachés ; les défis sont posés juste au-dessus de « Modifier la partie », et la version tient sous le logo. Pendant un tournoi, son bandeau reste seul en haut.
- **Points du Loup, triche** : une touche comptée toutes les 8 s au plus, pour que deux amis ne se passent pas le loup sans jouer (à appliquer aussi dans la base).

## 28.20 — Création de compte : la vraie raison quand ça rate
- Quand l'e-mail de confirmation ne peut pas partir (limite de Supabase sans serveur d'envoi), le jeu le dit et propose Google, au lieu de « patiente une minute ». E-mail déjà utilisé : c'est dit aussi. Après l'inscription, il est écrit que le compte ne marche qu'une fois le lien ouvert.

## 28.19 — Rejoindre un ami, enfin fiable
- **En ligne** : le salon écoute maintenant à deux portes (PeerJS et Supabase) et l'invité frappe aux deux. Avant, un raté de PeerJS ou un hôte parti envoyer le code (son téléphone met la page en pause) donnait « connexion impossible ». L'invité continue de frapper et entre dès que l'hôte revient ; le passage par le serveur est prêt tout de suite.
- **Amis** : un seul écran clair : ton code tout prêt, « Envoyer le lien » (menu de partage du téléphone, sans quitter le jeu), « Rejoindre un ami », et les étapes de la connexion avec un bouton Annuler. Chez un ami, il ne reste que son code et « Quitter ce salon ».
- **Salon sur téléphone** : « Joueur 1 », « joueurs », « bots », « Danser » reviennent, écrits en petit sous chaque bouton.
- **Égalités** : Loup, Zone, Dropper et Drapeau donnent la même place (et les mêmes points) à deux joueurs à égalité ; avant, le numéro du joueur décidait.
- **Solidité** : une erreur pendant une image ne peut plus figer la partie.

## 28.18 — Le salon dégagé
- **Salon** : plus aucun bouton devant les personnages. Sur un téléphone à l'horizontale, tout le bas tient sur une seule ligne et les défis montent en haut à gauche ; à la verticale, à plus de trois, on se met sur deux rangs. La place libre est mesurée sur chaque écran.
- Le niveau des bots se lit mieux au-dessus d'eux.

## 28.17 — Le fauteuil
- **Coin du feu** : le fauteuil est redessiné (velours capitonné, oreilles, accoudoirs roulés, coussin, plaid écossais) ; le compteur montre les points du jour, sans le maximum.

## 28.16 — Un vrai feu de cheminée
- **Coin du feu** refait d'après l'image de Clément : un lit de petites flammes fines et lumineuses, des bûches qui rougeoient sur une grille en fer, des braises dessous, un foyer en briques dorées par le feu.
- **La pièce** : des murs en bois, comme dans un chalet.

## 28.15 — Plafonds relevés
- **Points par jour** : 2000 au lieu de 800 dans les parties sans autre joueur en ligne, 4000 au lieu de 2000 en tout.
- **Coin du feu** : le volume du feu est gardé d'une visite à l'autre.

## 28.14 — Le son au coin du feu
- **Coin du feu** : un bouton 🔊 règle le feu, la musique et les sons sans quitter la pièce, et ouvre le choix de la musique. Le feu a maintenant son propre volume.
- **Flammes** redessinées : de vraies langues qui ondulent, s'affinent en pointe et se déchirent, avec un halo.

## 28.13 — Le grand feu
- **Coin du feu** : une cheminée plus grande, de vraies flammes qui montent et se déchirent, des bûches, des braises et des étincelles ; le feu éclaire les pierres et le plancher.
- **Corail** : il s'arrête devant le feu au lieu de passer sous le compteur.
- **Caméra** : on s'approche du feu en entrant, on recule en sortant.
- **Son** : le crépitement est trois fois plus fort, la musique s'efface derrière lui, et il se relance tout seul s'il n'a pas pu démarrer.

## 28.11 — Points de l'Épervier
- **Nids rejoints** : 1,5 point pour le premier, puis 0,5 de plus à chaque nid (10 nids donnaient 340 points, ils en donnent 37,5).
- **Joueur immobile** : un deuxième joueur ajouté sur le même écran mais que personne ne dirige est joué par un bot au bout de 6 s ; il reprend la main dès qu'il appuie. Les autres bots ne comptent plus sur lui pour attraper les oiseaux.
- **Les Nuages** : le nid du centre est retiré.

## 28.10 — Tout à portée de clic
- **Ligues** : « La saison jusqu'ici » ouvre le podium animé de la saison en cours et tes chiffres.
- **Coin du feu** : « Voir un exemple » montre les points et le corail qui sortent du feu (rien n'est gagné).

## 28.9 — L'étoile de Noël
- **Trailer refait** d'après la nouvelle feuille de Clément : l'étoile de Noël donne vie au bonhomme, puis s'envole au lever du jour. Une seule poursuite sur une seule île : deux chemins, le loup qui touche, le grand saut, la tyrolienne, l'aigle, et la zone qui avale tout derrière eux. L'étoile tombe dans l'océan, ils sautent, sont sonnés, la retrouvent. Sa magie construit les plateformes et le toboggan dans lequel ils sautent.
- **Titre avec son impact**, puis fondu sur l'image de la saison ; la musique s'éteint en douceur.

## 28.8 — Au coin du feu
- **La cheminée** : un salon cosy avec son feu, à ouvrir depuis le salon. Elle lance des points (1, 2 ou 3) et, très rarement, un corail. 120 points par jour au plus, en y restant toute la journée.
- **Bots débloqués** : ils ne restent plus coincés sous une plateforme ou contre un mur (Château, Épervier en bas à droite, Favelas, Épave, Neige).
- **Épervier** : les petits bouts qui gênaient sont retirés, la plateforme du milieu est décalée. **Parcours** : un mur en plus et un passage ouvert ; la souris n'est plus projetée dans les pics en traversant une plateforme hachurée.
- **Points** : Parcours selon le temps (la souris en gagne de plus en plus, le chat de moins en moins), Dropper dégressif (le premier arrivé gagne nettement plus), Drapeau × 0,4, tournoi refait avec les points de ligue qui s'ajoutent à chaque manche.
- **Tournoi** : podium de glace entre les manches, réservé aux joueurs (les bots n'y montent que s'il y a un seul joueur) ; nouveau bandeau au salon.
- **Historique des parties** avec les points gagnés, et **films** des 15 dernières parties jouées sur l'appareil.
- **Fin de saison** : podium animé de la ligue et bilan du joueur.
- **Boutique** : le pack en avant ; les traînées tombent et se posent au sol.
- **Fin de partie** : les boutons restent toujours visibles, le détail des points défile au-dessus.
- **Trailer** : la musique s'entend aussi sur iPhone en silencieux.

## 28.7 — Rejoindre un ami, même en 4G/5G
- **Liaison de dernier recours** : quand deux appareils n'arrivent pas à se joindre directement, la partie passe par le serveur du jeu au bout de quelques secondes (un peu moins fluide). Les deux doivent avoir la 28.7.

## 28.6 — Le trailer de Clément
- **Trailer réécrit** : ils construisent le bonhomme, il fond au lever du jour ; plateformes, aigle, falaise au-dessus de l'océan, la zone qui se referme ; ils sautent, trouvent le cristal, le sauvent et s'élancent du tremplin. Musique seule : plus de rires ni d'effets.
- **Titre « BANQUISE PARTY »** en grand, sans stalactites ni éclats, « Loup de Mer » dessous dans sa typo ; le trailer finit sur l'image de l'écran de chargement.

## 28.5 — Les Nuages
- **Épervier : deuxième carte, « Les Nuages »** : la toute première carte du mode (deux sorties à gauche, un trou à droite), en plein ciel, avec des nuages qui vident la niche de départ. Les courants d'air sont un décor pour l'instant.
- **Perles refaites carte par carte** : faïence (Favelas), flocon d'aurore (Neige), perle dorée (Épave), ambre (Grand Arbre), plasma (Zone), soleil (Nuages). Celle des Favelas retrouve sa place sous le toit.
- **Boutique épurée** : une vitrine par rayon ; le prix, l'achat et le cadeau sont dans la fiche de l'objet.
- **Cadeaux** : un mot à soi (60 caractères), et une arrivée en parachute devant son personnage.
- La rareté hadale devient rouge. Cerfs-volants des Favelas attachés à la colline.

## 28.4
- **iPhone** : le jeu ne reste plus tout petit au milieu quand on tourne le téléphone (Safari donnait un moment la taille d'avant).
- **Regarder un ami** : l'écran dit où en est la connexion, puis montre la partie, ou explique pourquoi c'est impossible, avec « Réessayer ». Elle n'est plus annulée en silence. Un téléphone sorti de veille se réinscrit tout de suite.
- Plus de bandes noires autour des cartes sur les écrans larges.

## 28.3 — Le matin de Noël
- **25 décembre seulement** : au réveil, un sapin, un cadeau à ouvrir en appuyant longtemps, et un coffre bathypélagique (`src/ui/noel.js`, `?noel` pour regarder la scène avant l'heure).
- **Défis de la semaine** : ils se remplissent sous les yeux du joueur en fin de partie, dès que le serveur a compté. Une partie au-delà de la limite horaire compte aussi pour les défis.
- **Points** : Loup, la place compte et plus le temps passé en loup ; Parcours, le chat gagne 10 puis de moins en moins, la souris de plus en plus et 10 si elle rapporte la perle ; Dropper, + 3 au premier arrivé.
- **Records du Dropper** : le sien et celui de tous les comptes, au salon, en jeu et à la fin.
- Pastille du pass : elle s'efface dès que le cadeau est pris. Bouton « − » pour les joueurs au salon, « + » et « − » plus gros. L'écran de chargement n'apparaît que complet.

## 28.2
- Le panneau rouge « ResizeObserver loop » ne s'affiche plus au salon : simple remarque du navigateur, et sa cause est corrigée.

## 28.1 — Audit complet
- **Sécurité du jeu en ligne** : un hôte malveillant pouvait glisser du code dans les points ou les couleurs du tournoi envoyés à ses invités. Tout message reçu est maintenant nettoyé, et un message absurde n'arrête plus le jeu (`tools/attaque_test.py`).
- **Base** : droits resserrés sur toutes les tables ; dix demandes au même instant ne passent qu'une fois (`tools/secu_test.py`).
- **Hors connexion** : le jeu se rouvre sans Internet dès la première visite (il en fallait deux).
- Dropper en solo : une chute ratée ne monte plus sur la marche en or.
- Nouveaux tests : messages piégés, droits de la base, six joueurs en ligne. Plan et résultats dans `docs/AUDIT.md`.

## 28.0 — La quête du bonhomme de neige
- **Trailer** entièrement refait : les amis hissent une dalle à la corde pour faire de l'ombre au bonhomme de neige, puis gagnent un cristal de glace dans chacun des six modes ; les six cristaux forment le dôme qui le protège, et son étoile monte briller au-dessus de lui. Plus personne ne court dans le vide.
- **Titre** géant, penché, taillé dans une banquise fissurée (trailer et écran de chargement).

## 27.9 — La cérémonie du tournoi
- **Fin de tournoi** : les places se dévoilent une par une, de la dernière à la première, sous les projecteurs ; la couronne se pose sur la tête du vainqueur et suit sa danse ; bouton « Passer l'animation ».
- **Podium** : marches en or, argent et bronze, noms au pied des marches (plus rien ne traverse un chapeau).
- **Loup et épervier** : plus de déguisement, une flèche rouge bien nette suffit.
- **Favelas et Épervier** : décors refaits (palmiers, pylônes posés au sol, montagnes, grand arbre), au salon et en jeu.
- **Perles** : centrées sur leur plateforme et recolorées pour se voir (Favelas, Zone, Épervier).
- **Jeu en ligne** : quand le serveur public qui relie les joueurs est en panne, le jeu passe par un secours.
- **Réglages** : luminosité du jeu. Les rires du mode Loup sont retirés.

## 27.8 — Les noms reviennent en haut
- **Barre du haut** : le nom de chaque section est de retour. Quand la place manque, il passe sous l'icône, puis il ne reste que de grandes icônes.
- **Poisson, oiseau, chevalier** : redessinés tout simples, et réunis en un seul « Perso des cartes » (automatique, ou un modèle au choix).
- **Ligues** : chaque joueur apparaît avec son personnage et sa tenue.
- **En ligne** : plus de fausse alerte quand le serveur de mise en relation a un raté ; le jeu réessaie seul.
- **Salon** : rappel des défis de la semaine, avec un raccourci.
- **Ligues** : le détail des points se déplie quand on le veut.
- **Épervier** : décor de nouveau lumineux et coloré, juste un peu adouci.
- **Podium** : les applaudissements s'éteignent en fondu quand on passe à la suite.
- **Bots de l'Épervier** : ils ne restent plus plantés au pied du tronc ni au bord d'une branche ; coincés, ils tentent leur chance.
- **Parcours** : souris + 2 pour le levier et + 3 pour la perle, chat + 3 s'il attrape la souris, + 3 au vainqueur.

## 27.7 — Section dorée du pass
- **Pass** : les bonus d'après le palier 30 ont leur propre section dorée, invisible tant qu'on ne l'a pas débloquée ; deux portes d'or s'ouvrent la première fois.
- **Salon** : le raccourci de la boutique mène droit à l'objet cliqué, qui s'illumine.

## 27.6 — Le toit du bonhomme de neige
- **Trailer** sans texte, et une histoire qui tient jusqu'au bout : le soleil fait fondre le bonhomme, ses amis font monter un toit de glace pour le protéger, puis tout le monde joue sur ces plateformes. Il est là dans chaque scène, avec l'étoile pour cœur.
- **Écran d'obtention** : un blason ou un cadre ne touche plus son nom.
- **Barre du haut** : plus d'espace entre les coraux et le compte.

## 27.5 — Dropper en solo
- **Dropper** : l'écran reste partagé jusqu'à la fin, même quand quelqu'un est arrivé ; sa case affiche sa place et son temps. Jouable seul, pour 1 point de ligue au plus par descente (relancer `supabase/1-schema.sql`).

## 27.4 — Une étoile est tombée du ciel
- **Trailer** refait, plus vivant : formes rondes, aurore boréale, igloos, pingouins ; les personnages ont des bras, une bouche et des expressions. L'histoire suit une étoile de mer : elle donne un cœur au bonhomme de neige, gèle l'eau en terrain de jeu, puis tout le monde saute pour la rattraper.
- **Écran de chargement** festif et animé, en trois couches.
- **Volumes** : musique et sons nettement plus doux, et le bas des curseurs est vraiment bas.
- **Neige** : retour du large bandeau d'aurore boréale ; playlist de Noël douce propre à la carte ; le canon s'entend tirer et ses boules font un bruit quand elles nous touchent.
- **Épervier** : décor plus pâle pour que les personnages ressortent ; plus de halo autour d'eux.
- **Tenues** : bec de l'oiseau redessiné ; la huppe et les oreilles passent derrière les chapeaux.
- **Podium** : applaudissements courts et discrets ; la couronne suit le vainqueur quand il danse.
- **Ligues** : les plafonds de points ne s'affichent plus, ils se règlent seulement dans l'administration.
- **Barre du haut** : le titre ne passe plus sur les onglets, quelle que soit la largeur.

## 27.3 — Trailer 3D, écran de chargement, ambiance de Noël
- **Trailer** de 43 secondes en vraie 3D, calé sur la musique, proposé une fois par appareil à la première visite ; bouton Passer, et à revoir depuis la page Pass.
- **Écran de chargement** de la saison : tout le monde s'envole du tremplin gelé. Une image pour l'ordinateur, une pour le téléphone.
- **Accueil** : une guirlande lumineuse et quelques flocons, le temps de la saison.
- **Jungle** : liseré clair autour des personnages, qui se détachent nettement du décor.
- **Taille** : en partie, habits et chapeaux sont un peu réduits ; un personnage habillé ne paraît plus plus gros. La zone de contact n'a jamais changé, elle est la même pour tous.
- **Podium** : plus d'acclamations.

## 27.2 — Récompenses des défis
- **Défis de la semaine** : les deux premiers rapportent des points de ligue (40 et 30), qui font aussi avancer le pass. Le troisième, vraiment dur, rapporte 5 coraux. Les trois réussis : un coffre. Relancer `supabase/4-defis.sql`.

## 27.1 — Musique, défis, cadeaux, tenues redessinées
- **Musique** : 24 morceaux, une playlist par lieu et par mode, fondus. Panneau ♪ (aussi dans la pause) : pause, suivant, précédent, répéter, volumes, choix d'une playlist, crédits.
- **Sons** : rires quand le loup change, pas dans la neige, glisse sur la glace, applaudissements au podium.
- **Tenues** : les 85 objets, les coffres et le personnage de base entièrement redessinés (matière, ombres, contours). Les bots n'ont jamais de tenue.
- **Taille** : le corps remplit exactement la zone de contact sur toutes les cartes ; poisson et oiseau affinés.
- **Coraux** : une vraie pièce, corail orange sur émail bleu.
- **Pass** : numéros sur médailles, paliers pris dans la glace qu'une boule de neige brise ; le palier 1 s'ouvre tout seul après l'achat.
- **Casier** : seulement ce qu'on possède. L'administrateur peut essayer tout le catalogue, sans le débloquer.
- **Défis de la semaine** et **cadeaux entre amis** (après `supabase/4-defis.sql`).

## 27.0 — Saison 1 « Banquise Party » : casier, pass, boutique
Visible une fois `supabase/3-saisons.sql` lancé dans Supabase ; avant, le jeu garde ses anciens personnages.
- **Coraux** : la monnaie du jeu. 100 à la création du compte, puis par le pass, les coffres et le podium des ligues (5, 4, 3 par semaine ; 15, 12, 9 par mois).
- **Casier** : 85 objets de Noël (couleurs, habits, chapeaux, danses, blasons, cadres, traînées, animaux), podium d'essai et 6 tenues préenregistrées.
- **Pass** : 30 paliers de 120 points de ligue, puis 2 paliers bonus. Proposé une fois à la création du compte, ou plus tard : les points comptent depuis le début de la saison.
- **Boutique** : objets exclusifs et coffres, avec les chances affichées et jamais d'objet en double.
- **Raretés** nommées d'après les profondeurs de l'océan, écran d'obtention et son propres à chacune.
- **En jeu** : les tenues se voient au salon, en partie et en ligne ; tout le monde commence avec le personnage de base. La couleur du casier est gardée en partie si elle est libre.
- **Podium** à la fin de chaque partie, avec la danse de chacun ; bouton « Danser » au salon.
- **Paramètres** : volume des sons, et partie sans traînées, animaux ni cadre.

## 26.4 — Bots de l'Épervier, écran partagé du Dropper
- **Épervier** : les quatre niveaux de bots se valaient presque. L'épervier calcule maintenant ses bonds, d'autant plus souvent que son niveau est haut, et les oiseaux forts esquivent mieux.
- **Dropper** : l'écran reste partagé du début à la fin, une case par joueur encore en course.

## 26.3 — Décors du salon et miniatures
- **Salon** : un vrai décor dessiné pour chacune des 8 cartes (navire et trésor, favelas sur la baie, lac gelé, arbre de la chouette, salle des machines, salon de la souris, volcan, gouffre), net sur tous les écrans et légèrement animé, à la place d'une vignette agrandie et floutée.
- **Modes** : chaque bouton est une miniature, avec le décor de la carte et une scène du mode. Même miniature dans le résumé de la partie.
- **Choix de la carte** : les cartes ne bougent plus, c'est le cadre qui glisse dessus et se pose sur celle qu'on veut. Toutes les cartes du mode sont visibles d'un coup.
- **Épervier** : la planche devant le nid de départ reste en place toute la manche.
- **Épervier** : des parties environ deux fois plus longues avec des bots. Les oiseaux esquivent quand on les serre, les plus forts ne se figent plus jusqu'à la fin du temps, et les éperviers ne chassent plus tous en même temps.

## 26.2 — Regarder un ami, compte privé
- **Regarder un ami jouer** : onglet Amis, « 👁 Regarder » à côté d'un ami en partie. On voit sa partie en direct, même s'il joue seul contre des bots, sans prendre de place. La partie suivante s'enchaîne toute seule, et on peut le rejoindre pour jouer. Ceux qui jouent voient le nombre de spectateurs (6 au plus).
- **Compte privé** (dans sa fiche 👤) : on reste classé, mais les autres lisent « Joueur privé » à la place du pseudo. Le serveur ne l'envoie même pas. **`supabase/1-schema.sql` est à relancer.**
- Orbes : fini les portails colorés. Chaque carte a la sienne, dans ses tons : boule de Noël en verre rouge coiffée de neige, perle de nacre rosée dans l'Épave, bille de verre bleue aux Favelas, goutte de sève dans le Grand Arbre.
- Épervier : les bots sortent du nid l'un après l'autre, plus tôt, et ne se figent plus. Un oiseau qui prenait peur se réfugiait sur la planche, hors d'atteinte, et tout s'arrêtait : la planche ne sert plus qu'à sortir.
- Épervier : entre deux branches du même étage, on tombe vraiment (trois trous étaient si étroits qu'on les passait en courant). La chenille ne marche plus dans le vide.
- Choix de la carte : on fait glisser la vue au doigt ou à la souris, avec de l'élan ; à la souris, elle suit aussi le mouvement sans cliquer. Plus de voile bleu quand on touche l'écran.
- Parcours en ligne : les rôles (chat, souris) s'échangent bien d'une partie à l'autre.

## 26.1 — Cercles au salon
- Les cercles d'eau sous les persos reviennent, fins et discrets, avec les reflets.

## 26.0 — Les points de Clément, tournois et décors
- **Nouveau barème de ligue** (plus aucun point au temps) : Loup (touches, pas loup à la fin, le moins longtemps loup), Épervier (prises de l'épervier du début, tout le monde pris, nids rejoints × 1,5 par manche), Drapeau (score ÷ 2, drapeau à la fin, meilleur score), Zone, Dropper, Parcours. Multiplié par la force moyenne des adversaires et le nombre de joueurs. **`supabase/1-schema.sql` est à relancer.**
- Tournoi : + 5 points à tous ceux qui l'ont joué, + 10 au vainqueur (× 1,2 en 5 manches, × 1,5 en 7). Le serveur refait lui-même le classement du tournoi.
- Fin de partie : le détail des points, action par action. Les plafonds ne sont plus montrés qu'à l'administrateur, qui règle aussi tout le barème.
- Tournoi : podium animé après chaque manche (la caméra s'approche, les marches montent, les persos tombent dessus, les points s'ajoutent) et grand final avec couronne et confettis. Au salon : manche en cours et points de chacun bien en vue ; quitter une partie ne perd plus le tournoi.
- Drapeau : sur la carte Neige, la glace accélérait le poursuivant (jusqu'à deux fois la vitesse normale) et freinait le porteur. Dans ce mode, elle ne glisse plus : tout le monde va à la même vitesse. En ligne, un joueur en retard rattrape plus doucement.
- Épervier : une planche devant le nid de départ empêche les oiseaux de tomber en sortant ; elle change de côté à chaque manche et les éperviers passent au travers. En bas à droite, la branche presque verticale est maintenant un vrai mur : on ne passe plus au travers.
- Arrière-plans refaits : Favelas (baie, colline habitée, téléphérique), Neige (aurore, montagnes, village), Épave (rayons doux, baleine, cité engloutie). Le bonhomme de neige a retrouvé son cou. Orbes redessinées, lisibles sur tous les fonds.

## 25.1 — Les bots depuis le salon
- « 🤖 − / + » en bas du salon : on ajoute ou on retire un bot sans ouvrir les réglages. Leur niveau se choisit toujours dans « Modifier la partie ». Chez un ami, seul le chef du salon y a accès.
- Salon : les persos sont posés sur un vrai sol, avec leur ombre et leur reflet, au lieu de flotter sur des flaques.

## 25.0 — Le grand salon et les amis
- Accueil refait : le salon et ses persos occupent tout l'écran. La partie est résumée en bas à gauche (un appui ouvre les réglages), « Lancer » est en bas à droite, rien à faire défiler.
- Écrans de téléphone : l'interface est dessinée à la vraie taille de l'écran (elle était réduite, ce qui pouvait la couper et laisser un grand vide). Vérifié en huit formats, à l'horizontale et à la verticale.
- Onglet Amis : ajouter un ami par son pseudo, voir qui est en ligne, rejoindre son salon ou l'inviter ; le code de salon est au même endroit. **`supabase/1-schema.sql` est à relancer.**
- Ligues : une page entière (podium, classement, ta place, tes plafonds du jour, barème).
- Hors connexion : un avis dit qu'on ne peut pas jouer en ligne ; le jeu se rouvre et se joue sur cet écran sans réseau.
- Le Grand Arbre : branches redessinées d'après les annotations de Clément, on ne tombe plus que devant les nids, passage en bas à droite, branche du bas en deux parties penchées, perles tout en bas. Horizon, lac, montagnes et jungle au fond ; une chouette suit l'épervier des yeux depuis le tronc.
- Bots de l'Épervier : les débutants ne restent plus bloqués 10 s au nid ; tous savent se laisser tomber et contourner l'épervier.
- Conditions d'utilisation : ce que voient les amis.

## 24.1 — L'Épervier dans un grand arbre
- Nouvelle carte « Le Grand Arbre », d'après le dessin de Clément : au crépuscule, dans les airs, deux nids tenus par deux grandes branches, un réseau de branches entre les deux et, au centre, le tronc creux d'où sort l'épervier. Une branche monte et descend en haut à gauche. Chenille, coccinelle, araignée, lucioles, feuilles qui tombent.
- Plus de sol : qui tombe (oiseau ou épervier) est ramené au centre, sur le tronc. L'oiseau est protégé un court instant.
- Devant les nids, il n'y a que le vide, et l'entrée est interdite aux éperviers : ils ne peuvent plus y camper. Contre le camping des oiseaux, une branche feuillue remplace le bloc rayé : elle pointe à 7 s et pousse tout le monde dehors à 10 s.
- Perles : une paire de chaque côté du tronc, à tour de rôle, de tout en bas à tout en haut seulement.
- Bots : nouveaux graphes de saut ; les oiseaux Avancé et Impossible choisissent leur moment pour sortir, évitent les branches où l'épervier arrive avant eux et savent se laisser tomber pour lui échapper.
- Corrigé : en Épervier, un nouveau ticket de points était ouvert à chaque manche. Le serveur ne comptait donc que la dernière manche, souvent « trop courte » : une partie gagnée pouvait ne rien rapporter. Un seul ticket par partie désormais.
- Fin de partie vérifiée à un seul endroit : dès qu'il n'y a plus d'oiseau libre, la partie se termine, quel que soit le moment où le dernier est pris. En ligne, les invités ne voient plus « attrapé à la manche null ».
- Points de ligue : plafond du jour à 2000 (au lieu de 1000), dont 800 (au lieu de 400) sans autre joueur en ligne ; une partie compte dès 15 s (au lieu de 30). **`supabase/1-schema.sql` est à relancer.**

## 24.0 — Un seul écran : le salon
- Le menu et le salon en ligne ne font plus qu'un : le salon est l'écran d'accueil de tout le monde, avec ou sans compte. Réglages à gauche (mode, bots, durée, tournoi), scène avec les persos et joueurs de cet écran au centre, carte et amis à droite.
- Joueurs de cet écran : « + Joueur sur cet écran », chacun avec son nom, ses commandes (clavier avec ses touches, manette, tactile) et, s'il a un compte, sa place (code à 6 chiffres). Une manette qui appuie sur A prend un joueur, ou en ajoute un. L'écran « Préparez-vous » disparaît : on essaie ses touches directement dans le salon.
- Sans ami en ligne : « Lancer la partie » joue sur cet écran. Avec des amis : chacun clique « Prêt ! ». « Inviter des amis » ouvre le salon en ligne (code, lien, QR) ; « Rejoindre un ami » est toujours là. Dans le salon d'un ami, on voit ses réglages sans pouvoir les changer.
- Tournoi en ligne : plusieurs manches entre amis à distance, classement au cumul des points avec les pseudos, podium sur chaque appareil, « Prêt ! » entre les manches.

## 23.6 — Épervier équilibré
- Une plateforme qui descend aussi à droite (à la place des deux marches) : les deux arrivées du haut se méritent pareil.
- Une paire de perles par manche, selon le côté de départ : du palier du haut de la niche de départ au bas de l'arrivée.

## 23.5 — Épervier : carte agrandie, plus de camping
- Carte agrandie (14 × 9 au lieu de 12 × 8) et redessinée d'après le croquis de Clément : petite pente du bas (étages 2 → 3), petite pente sous l'ouverture, pente du milieu coupée en bas pour passer, bout de plateforme contre la falaise et seuil devant l'arrivée retirés, toutes les pentes à la même inclinaison (1 étage pour 1,5 case).
- Les deux niches sont maintenant pareilles : deux sorties chacune (en bas et en haut).
- Le côté de départ est tiré au sort à la première manche (puis les manches alternent).
- Fini le camping : à 7 s les marches de la niche de départ tremblent (« Sortez ! »), à 10 s elles rentrent dans le mur et un bloc pousse dehors ceux qui y sont restés.
- Une plateforme démarre tout en haut à chaque manche et descend doucement jusqu'à l'étage 5 : elle ouvre peu à peu le chemin de la sortie du haut à gauche.
- Bots : nouveaux graphes de saut, ils sortent aussi par le haut à droite et n'attendent plus dans la niche au-delà de 8 s. Tous les sauts vérifiés : chaque plateforme est atteignable, aucune impasse, dans les deux sens.

## 23.4 — Rejouer, points clairs, anti-triche, suggestions
- En ligne : « Prêt ! » directement sur l'écran des résultats. Quand tout le monde est prêt, la partie suivante part sans repasser par le salon (« Retour au salon » reste possible). Entrée = prêt.
- Points de ligue : nouveau barème, plus simple et expliqué dans l'écran Ligues (« Comment sont comptés les points ? ») : 1 point par minute jouée, 4 points par adversaire battu (selon sa force), bonus de victoire de 6. Le détail s'affiche en fin de partie (« +21 points de ligue (3 min · 3 adversaires battus · victoire) »). À égalité, personne n'est battu.
- Plafonds relevés : 60 points par partie (au lieu de 40), 1000 par jour (au lieu de 300), dont 400 au plus en parties contre des bots ou sur le même écran ; 20 parties comptées par heure. L'écran Ligues montre où on en est aujourd'hui.
- Anti-triche : le jeu n'annonce plus ni ses points ni sa durée. Le serveur ouvre un ticket au début de chaque partie, mesure lui-même la durée, n'accepte qu'une partie à la fois par compte ; en ligne, chaque appareil contrôle le classement envoyé par l'hôte et une partie trafiquée est annulée et signalée à l'administrateur.
- Sécurité : les codes et places du jeu sur un même écran (J2, J3…) n'étaient pas protégés dans la base ; ils le sont, comme toutes les nouvelles tables.
- Suggestions : ⚙️ Paramètres → « Faire une suggestion » (idée, bug, carte…), avec ou sans compte. L'administrateur répond et clique « Traiter » dans le nouvel onglet 💡 Suggestions (pastille quand il y en a de nouvelles) ; le joueur qui a un compte reçoit une notification dans le jeu avec la réponse.

## 23.3 — Plusieurs joueurs sur un même appareil en ligne
- Dans un salon en ligne, chaque appareil peut accueillir jusqu'à 3 joueurs de plus : « + Joueur sur cet écran » sous la scène. Par exemple deux sur l'ordinateur et un sur son téléphone. Chacun choisit son nom et ses commandes (clavier avec ses propres touches, manette, tactile) ; 6 joueurs au plus dans le salon.
- Les joueurs ajoutés apparaissent sur la scène du salon, partagent le « Prêt ! » de leur appareil et jouent comme les autres (prédiction et recalage chez l'invité, bot de remplacement si l'appareil se déconnecte, reprise à la reconnexion).
- Les points vont au compte de l'appareil (son joueur principal) ; les joueurs ajoutés jouent en invités.

## 23.2 — Versions mélangées
- Corrigé : « Oups, une erreur » au démarrage quand le navigateur gardait une ancienne page avec des scripts récents (juste après une mise à jour, ou réseau coupé pendant le chargement). La page porte maintenant sa version : si elle ne correspond pas aux scripts, le site vide ses copies et recharge tout depuis le réseau ; si les serveurs ne sont pas encore à jour, il affiche « Mise à jour en cours… » avec « Réessayer » au lieu de planter. Les rechargements automatiques vers une nouvelle version passent aussi par ce rechargement propre.
- Corrigé : au retour de « Continuer avec Google » ou d'un lien de confirmation par e-mail, le nettoyage de l'adresse plantait (le nom de l'historique du navigateur était confondu avec une fonction du jeu).

## 23.1 — Audit
- En ligne : quand l'onglet de l'hôte n'était pas au premier plan (autre fenêtre, autre onglet), le navigateur figeait sa boucle de jeu et la partie se bloquait ou sautait pour tout le monde (décalages de 80 à 600 px mesurés sur la Neige). La partie continue maintenant d'avancer chez l'hôte même onglet caché : l'écart retombe à quelques pixels.
- En ligne : un invité qui passe sur une autre appli en tenant une direction ne fonce plus indéfiniment chez les autres ; il s'arrête après 0,3 s sans nouvelles.
- Bots (Neige) : une fois la glace du lac de droite cassée, ils savent de nouveau y plonger (avant, le fond du lac devenait inaccessible et le loup tournait en rond).
- Salon d'accueil sur téléphone en paysage : « Jouer sur cet écran » reste visible à droite au lieu de passer sous l'écran.
- Sécurité : les noms du classement de fin sont toujours échappés (un pseudo tapé en ligne ne peut plus injecter du code dans la page) ; le journal des connexions ne se remplit plus par des appels répétés.

## 23.0 — L'accueil, c'est ton salon
- Avec un compte, l'accueil est directement ton salon en ligne, façon Fortnite : ton perso sur sa flaque, le code à partager, les réglages du salon (mode, carte, durée, bots, niveau) au-dessus des commandes (Prêt). Seul le chef du salon change les réglages. Le salon s'ouvre tout seul au nom de ton compte.
- À droite : « 🎮 Jouer sur cet écran » pour le menu habituel (seul ou à plusieurs sur un ordi, avec ou sans bots), et « Rejoindre un ami » avec son code. Dans le menu habituel, « ‹ Mon salon » ramène à l'accueil.
- Sans compte (invité), l'accueil reste le menu habituel, avec « 🌐 En ligne ».

## 22.6 — Remplissage automatique
- Corrigé : « Oups, une erreur » (keyboard.js) quand le navigateur remplissait tout seul l'e-mail ou le mot de passe. Ce remplissage envoie de fausses frappes sans touche, que le jeu ignore désormais.

## 22.5 — Pseudo de l'administrateur
- L'administrateur peut prendre un pseudo qui contient un mot réservé (par exemple « Clément_admin ») ; pour tous les autres, « admin », « modo »… restent interdits.

## 22.4 — Pseudo plus long
- Le pseudo peut faire jusqu'à 13 caractères (au lieu de 12), sur le compte comme pour le nom en ligne.

## 22.3 — Comptes branchés
- Le site est relié au projet Supabase de Loup de mer : les boutons 👤 Compte et 🏆 Ligues apparaissent, avec l'accueil Créer un compte / Se connecter / Jouer en invité.

## 22.2 — Chacun son compte sur le même écran
- À l'écran « Préparez-vous ! », chaque joueur humain peut prendre sa place avec son compte. Sur son téléphone, il ouvre sa fiche et touche « Jouer sur l'écran d'un ami », puis tape le code à 6 chiffres sur sa place (J2, J3…). Pas de mot de passe tapé chez un autre, marche aussi avec Google, et son téléphone reste connecté.
- Ses points de ligue vont sur son compte, et son pseudo remplace « Joueur 2 » sur sa carte et dans le classement de fin. L'écran de fin montre les points de chacun.
- Côté serveur : un code dure 10 minutes, une place 12 heures, et au plus 30 codes faux par minute pour tout le site, contre ceux qui essaieraient tous les codes.

## 22.1 — Mode invité
- À la première visite (quand les comptes sont branchés), un accueil propose « Créer un compte », « Se connecter » ou « Jouer en invité ». Le jeu reste entièrement jouable sans compte ; le choix est retenu sur l'appareil.
- En invité, rien n'est gardé sur un compte (points de ligue, progression, et plus tard casier et cartes créées). L'écran de fin le rappelle, avec un lien pour créer un compte. Le bouton 👤 affiche « Invité · Se connecter ».

## 22.0 — Les comptes
- Comptes avec Supabase, comme dans L'école des élèves : inscription par e-mail (adresse à confirmer) ou « Continuer avec Google », 15 ans minimum et conditions à accepter, mot de passe oublié, suppression du compte. Bouton 👤 en haut à gauche du menu.
- Un seul appareil connecté à la fois : se connecter ailleurs déconnecte le précédent.
- Pseudo unique (3 à 12 caractères), contrôlé par le serveur contre une liste de mots interdits (majuscules, accents, espaces et chiffres déguisés ignorés). En ligne, le pseudo du compte remplace le nom tapé à la main.
- Ligues de la semaine et du mois (🏆), tous modes ou un seul : podium, classement, gagnant de la période précédente. Chaque partie terminée rapporte des points calculés par le serveur selon la place, les adversaires (humains, bots et leur niveau) et la durée, avec un plafond par partie et par jour, et un garde-fou contre les résultats inventés. Les points gagnés s'affichent à la fin de la partie.
- Administration (réservée au compte admin) : statistiques du site et de chaque mode (parties, durée, en ligne, bots, cartes, chiffres propres au mode, heures de jeu, visites, comptes actifs) ; joueurs (avertir, suspendre, réexamen, pseudo, ligues, correction des points) ; réglages des ligues ; pseudos interdits.
- Tant que le projet Supabase n'est pas branché (`src/account/config.js`), rien ne change : les boutons restent cachés.

## 21.3 — La scène du salon
- Salon en ligne : les joueurs sont là en vrai, chacun debout sur sa petite flaque, en perspective (toi devant au centre, les autres en V derrière), sur le décor flouté de la carte choisie. Au-dessus de chacun : son nom, une couronne pour le chef du salon, une petite tête de robot pour les bots, et son état (prêt, pas prêt, aux résultats). Les persos changent avec la carte (poissons, enfants, chevaliers, lutins…). Anneau vert et petits sauts de joie quand on est prêt.
- Le message « En attente… » ne déborde plus : il a sa propre ligne, centrée ; le champ du pseudo disparaît une fois dans le salon (ton nom est au-dessus de ton perso).
- Bots, Neige : quand tu es sous la glace du lac, le loup ne reste plus planté au-dessus de toi comme s'il t'avait touché : il va piétiner la plaque de glace la plus proche pour la casser et plonger.

## 21.2 — Le salon
- Salon en ligne façon Fortnite : chacun clique sur « Prêt ! » ; quand tous les joueurs du salon sont prêts, compte à rebours de 3 s et la partie part toute seule. Seul le chef du salon (👑) change les réglages, et chaque changement remet tout le monde « pas prêt ». La liste montre l'état de chacun (prêt, pas prêt, aux résultats, reconnexion).
- Fin de partie en ligne : « Retour au salon » ou « Quitter le salon » (retour au menu) pour chacun ; le chef qui quitte ferme le salon pour tous. Un joueur qui arrive pendant une partie attend la suivante dans le salon.
- Quitter la page ne fait plus quitter le salon : la place est gardée 2 min (un bot joue pendant ce temps en pleine partie) ; on se reconnecte seul, y compris en rouvrant la page, et on reprend son personnage.
- Nombre de bots dans le salon : on peut remplir toutes les places libres (le choix était bloqué par le nombre de joueurs du menu local). Les invités voient les bots dans la liste.
- Bots : ils ne rebondissent plus sans fin sur les trampolines (favelas surtout) ; relancés par un rebond, ils en sortent vers leur but.

## 21.1 — La Neige retouchée
- Lac : plus de bande sous la glace. L'eau est sous la glace, au ras de l'étage 1 côté château, et monte sous la rampe et sous le bonhomme de neige (comme une nappe) ; la plateforme dans l'eau du croquis est revenue.
- Glace du lac : elle se fend quand on marche dessus puis casse pour la partie (à gauche et à droite) ; éclats et morceaux qui flottent ; cascade gelée là où la nappe monte. En dessous, on nage (brasse plus forte qu'avant, pour pouvoir remonter).
- Château : créneaux à la place du chemin de ronde, rebord contre le mur gauche pour monter au couloir du canon, demi-étage prolongé au-dessus du bout du couloir ; plus beau (pierres taillées, porte à herse, bannières, pilotis).
- Courbe de glace : elle projette plus loin ; la petite pente à sa droite est raccourcie (elle ne gêne plus).
- Bonhomme de neige : la tête repose sur les épaules, quatre bois en zigzag que l'on grimpe ; l'étoile est descendue juste au-dessus du bois en haut à droite : on saute dessus, elle monte et dépose près du sommet.
- Boules de neige : elles figent un instant en plus de bousculer.
- Menu : vignettes collées (La Neige en haut à gauche, Les Favelas en haut à droite, L'Épave dessous) ; la sensibilité et les touches de J2 passent dans « Paramètres », en haut à droite.
- Bots : ils évitent de rester dans l'eau et savent en ressortir là où la glace a cassé.

## 21.0 — La Neige
- Nouvelle carte **La Neige** (d'après le croquis de Clément), jouable en Loup et en Drapeau : château à gauche, bonhomme de neige à bois de renne à droite, sapin-tremplin, sucres d'orge, guirlandes qui clignotent, flocons qui tombent en arrière-plan, aurore et lune.
- Les plateformes sont des blocs de glace couverts de neige ; on soulève de la neige en courant et en atterrissant. Toutes les pentes ont la même inclinaison (1 étage pour 1,5 unité).
- Courbe de glace au milieu : on y glisse, on prend de l'élan en descendant et on est projeté au bout (même règle pour tous). En Drapeau, le drapeau attend au fond.
- Lac gelé en bas : la glace glisse ; par les trois trous on plonge dans l'eau (on avance et on tombe plus lentement, une brasse par appui pour remonter), on peut nager sous la glace d'un trou à l'autre ; éclaboussures et petits poissons qui s'enfuient.
- Étoile dorée en haut à droite : elle tourne, ses bouts aplatis portent les joueurs comme une roue à aubes.
- Canon à boules de neige en haut à gauche : il tire à intervalle régulier et bouscule un peu qui il touche.
- Deux paires de perles éloignées, trois buissons de Noël où se cacher, bonnet à pompon pour les personnages.
- Sélecteur de cartes du Loup en grille : Les Favelas en haut à gauche, La Neige en haut à droite, L'Épave en bas à droite.
- Accueil plus clair : trois groupes (la partie, le déroulement, les commandes) ; ce qui concerne les bots en ambre, le niveau des bots en sous-ligne seulement quand il y en a, et une ligne qui dit qui joue (« 2 humains + 2 bots intermédiaires »). La description du mode passe sous les cartes.

## 20.12 — Tournoi aux points cumulés
- Tournoi : toutes les manches sont jouées et le classement se fait au cumul des points de toutes les manches (vrais points en Drapeau, points de place dans les autres modes) ; le nombre de manches gagnées est affiché et départage les égalités.
- Tournoi de Drapeau : chacun change de zone à chaque manche (jamais la même deux manches de suite, chacun passe par toutes les zones).
- En partie, sous chaque pastille : points cumulés et manches gagnées.
- Menu du Loup : Les Favelas en haut, L'Épave en bas.

## 20.11 — Zones droites, cartes lisibles, bots débloqués
- Drapeau : retour aux zones droites d'origine (lignes au milieu exact, parts égales à 5 et 6 joueurs), sans cercle neutre autour du drapeau.
- Menu : quand un mode a deux cartes (Loup : L'Épave et Les Favelas), chacune a sa case, séparée de l'autre, avec la carte vue en entier et son nom dessous (avant, les deux images recadrées étaient collées).
- Zone : quand la zone se ferme, les bots ne s'empilent plus immobiles sur la croix ; ils restent autour et se battent jusqu'au bout.
- Épervier : les éperviers bots qui gardent un poste patrouillent au lieu de rester plantés.

## 20.10 — Rejoindre un salon : plus fiable, erreurs expliquées
- Plus de serveurs pour aider deux appareils à se joindre (STUN de Google et de Cloudflare, en plus des relais de PeerJS) ; emplacement prévu pour un relais TURN à soi (src/net/ice.js), indispensable quand la 4G/5G bloque la connexion directe.
- Rejoindre : deux essais au lieu d'un, 20 s d'attente au lieu de 12.
- Message clair quand les deux appareils ne parviennent pas à se joindre, avec les solutions (même Wi-Fi, partage de connexion de l'hôte).
- Bouton « Tester mon réseau » dans l'écran en ligne : dit si la connexion directe et le relais sont possibles depuis cet appareil.

## 20.9 — Épervier à 6
- Cinq places de départ distinctes de chaque côté (au sol et sur les marches de la colonne) : à 6 joueurs, deux oiseaux partaient du même point, faisaient exactement le même trajet et semblaient n'en faire qu'un (et se faisaient prendre ensemble).
- Oiseaux bots : départs échelonnés et deux chemins (sortie du bas ou du haut, vers la perle) ; point d'arrivée bien à l'intérieur du trou.
- Éperviers bots : chacun chasse un oiseau différent ; sans oiseau à lui, il garde un poste (sortie, milieu, arrivée) au lieu de suivre les autres éperviers en tas.
- Entre bots Impossible à 6 : parties de 2 à 7 manches au lieu de 1 ou 2.

## 20.8 — Zone : les sauts sur la tête comptent de nouveau
- En ligne : un saut sur la tête est jugé aussi d'après ce que l'invité voyait à l'écran (les autres y sont affichés avec un léger retard). Avant, le contact était reconnu mais pas « par le dessus », et un bot qui bougeait ne perdait pas de vie.
- Bots en forme : ils ne fuient plus qu'à 2,6 cases (au lieu de 4,5), ils restent attrapables ; affaiblis, ils gardent 5 cases.

## 20.7 — Zone : bots stratèges, fermeture complète rétablie
- La zone se ferme de nouveau complètement pour les 10 dernières secondes (elle garde son arrivée plus tardive et ses pauses).
- Bots : ils temporisent. Ils gardent leurs distances, restent dans la zone de dans 7 s, ramassent les cœurs, et ne se battent qu'avec un avantage net (plus de vies que la cible, ou cible à une seule vie) ou sur une occasion franche (adversaire juste en dessous). Tôt dans la partie, ils ne traversent plus la carte pour un combat ; en fin de partie, celui qui est en retard de vies attaque le meneur.
- Entre bots Impossible, à 4 : 3 touches avant l'arrivée de la zone sur 6 parties (au lieu de la plupart des vies perdues dans les 30 premières secondes) ; les parties vont jusqu'à la fermeture.

## 20.6 — Zone : zone plus lente, bots qui survivent
- La zone arrive plus tard (à 30 % de la partie au lieu de 20 %) et se resserre plus doucement (55 %, pause, 30 %, pause), jusqu'à un petit cercle autour de la croix pour les 10 dernières secondes. Elle ne se ferme plus complètement (tout le monde mourait à la fin).
- Bots : ils anticipent la zone (où elle sera dans 7 s), fuient quand il leur reste une ou deux vies ou qu'ils viennent d'être touchés, vont chercher les cœurs de plus loin quand ils sont affaiblis, et n'attaquent que quand le combat est favorable (au moins autant de vies que la cible, ou cible à une vie). Ils fuient sans sortir de la zone.
- Favelas : un des départs ajoutés en v20.0 était à l'intérieur du toit d'une maison (le joueur restait coincé, même à 2) ; il est déplacé sur le toit de la tour de gauche.
- Entre bots Impossible, à 4 sur 2 minutes : parties de 85 s en moyenne au lieu de 41 s ; vies perdues dans la zone : 6 au lieu de 14.

## 20.5 — Commandes tactiles invisibles
- Plus aucun dessin pour le tactile : ni bouton de saut, ni repères. Les zones restent les mêmes, invisibles : partie gauche de l'écran pour se déplacer (gauche / droite), partie droite pour sauter.

## 20.4 — Carte noire et anciennes versions
- Carte noire au retour dans l'appli : Android vide les images de la carte quand l'appli passe en arrière-plan ; elles sont maintenant redessinées au retour (et dès qu'une perte est détectée).
- Mise à jour automatique : l'appli installée restait ouverte des jours sur une ancienne version. À chaque retour au premier plan (et toutes les 5 min), elle vérifie la version en ligne et se recharge au menu (jamais en pleine partie ni dans un salon en ligne).

## 20.3 — En ligne : saut fiable avec une connexion faible
- Quand les commandes d'un invité arrivent en retard, l'hôte le fait avancer en devinant, puis, dès qu'elles arrivent, le remet où il était et rejoue ses vraies commandes : un saut fait au bord d'une plateforme n'est plus perdu.
- Pendant ce temps, l'invité repart de sa vraie position (et non de celle devinée par l'hôte) : moins de recalages.
- L'hôte ne rattrape plus deux pas d'un coup tant qu'il attend des commandes (le retard s'emballait).
- En ligne, tout le monde utilise la sensibilité de l'hôte (des réglages différents faisaient recaler l'invité sans arrêt).
- Test local (?jit) : message copié à l'envoi, comme une vraie connexion.

## 20.2 — Grandes zones tactiles
- Plus de petites flèches : la moitié gauche de l'écran sert à se déplacer (sa partie gauche pour aller à gauche, le reste pour aller à droite), la moitié droite à sauter. Le haut (scores) reste libre, le bouton pause aussi.
- Les zones sont signalées discrètement les 6 premières secondes, puis s'éclairent seulement sous le doigt.

## 20.1 — En ligne : contacts justes, plus de joueurs qui flottent
- Contacts compensés : l'hôte garde 0,5 s de positions et, quand un invité touche quelqu'un, il compare aussi avec la position que cet invité avait à l'écran (retard de sa connexion compris). Les touches « vues » à l'écran comptent.
- Plus de joueurs figés en l'air : si les commandes d'un invité arrivent en retard, l'hôte le fait continuer dans sa direction puis saute les commandes rattrapées (v19.9 le faisait attendre, il flottait chez les autres).
- Autres joueurs affichés avec moins de retard (60 ms au lieu de 100) ; un instantané en retard prolonge le mouvement au lieu de figer puis sauter ; une téléportation n'est plus confondue avec un long déplacement.
- L'invité envoie son aller-retour à l'hôte chaque seconde ; instantané partiel reçu avant le premier complet ignoré.
- Outil de test : ?jit=60 ajoute un retard variable (gigue) au jeu en ligne local.

## 20.0 — Jusqu'à 6 joueurs
- 2 à 6 joueurs dans tous les modes sauf Parcours (toujours à 2), en local comme en ligne, avec jusqu'à 5 bots.
- Joueur 5 (vert) : pavé numérique 4 / 8 / 6 ; Joueur 6 (rose) : V / B / N. Manettes et tactile comme les autres.
- Deux départs de plus sur chaque carte, choisis sur des plateformes existantes (cartes inchangées).
- Drapeau à 5 et 6 : zones réglées par des parties entre bots (à 6, les zones du haut restent un peu plus dures à tenir).
- Dropper : au-delà de 3 joueurs, l'écran partagé passe sur deux rangées.
- Bandeau du haut, cartes de préparation et classement resserrés à partir de 5 joueurs.

## 19.9 — Tactile fiable, jeu en ligne plus fluide
- Tactile : les boutons ne se bloquent plus. À chaque geste, le jeu relit tous les doigts posés (avant, un événement perdu laissait une flèche enfoncée ou inactive) ; zones de toucher un peu plus larges ; appui long, zoom et menus du navigateur bloqués sur les boutons ; tout se relâche si l'appli passe en arrière-plan.
- En ligne : l'hôte rejoue exactement les commandes de chaque invité (avant, en cas de retard, il en fusionnait plusieurs et l'invité était recalé en arrière) ; il rattrape jusqu'à 0,25 s si son appareil hoquette.
- En ligne : plateformes mobiles et carré tournant avancent aussi chez l'invité et le portent (fini les glissades suivies d'un recalage) ; les autres joueurs debout sur une plateforme mobile restent dessus à l'écran.
- En ligne : instantanés datés sur l'horloge de la partie, autres joueurs plus réguliers.
- Installation : marche à suivre pour Mi Browser (favori → écran d'accueil), Chrome restant conseillé.

## 19.8 — Installation sur tous les téléphones
- Quand le téléphone ne propose pas l'installation (Xiaomi, Redmi, POCO, navigateurs intégrés, Firefox…), « Installer » explique la manipulation propre au navigateur utilisé : Chrome, Samsung Internet, Firefox, Edge, Opera, Safari.
- Xiaomi, Redmi, POCO (et Oppo, Realme, Vivo, Huawei) : rappel de l'autorisation « Raccourcis sur l'écran d'accueil » à donner à Chrome, sans laquelle l'icône n'apparaît pas.
- Navigateur Xiaomi ou navigateur d'une appli (Instagram, Snapchat…) : invitation à ouvrir le jeu dans Chrome, avec un bouton pour copier le lien.

## 19.7 — Drapeau rééquilibré, carré qui accélère
- Le carré du Château tourne lentement au départ puis de plus en plus vite selon la durée de la partie (environ 4 fois plus vite à la fin, sans s'affoler).
- Cercle neutre autour du socle du drapeau : on n'y marque pour personne (la zone qui contenait le socle marquait dès qu'elle ramassait le drapeau).
- Limites des zones réglées par des centaines de parties entre bots de même niveau (carte inchangée) : à 4 joueurs, 21 / 21 / 29 / 29 % des points au lieu de 18 / 12 / 30 / 40 % ; à 3, 29 / 37 / 35 % au lieu de 22 / 30 / 47 %.
- Bots : un bot qui prend le drapeau loin de chez lui rentre dans sa zone par le plus court (avant, il restait planté) ; aucun bot n'est moins fort.

## 19.6 — Choix de la manière de jouer
- Sur l'écran de préparation, chaque joueur choisit lui-même : ⌨️ Clavier, 🎮 Manette ou ✋ Tactile (un seul joueur au tactile ; Tactile grisé sur un ordinateur sans écran tactile).
- Le choix est respecté en partie : plus de boutons tactiles qui s'affichent d'eux-mêmes ; une manette choisie mais pas encore branchée est prise dès qu'elle apparaît (« branche-la et appuie sur A »), jamais remplacée par le clavier.

## 19.5 — Bouton « Jouer au doigt »
- En partie, sur téléphone et tablette, un bouton « ✋ Jouer au doigt » sous le chrono affiche les commandes tactiles, quel que soit le téléphone (caché sur un ordinateur sans écran tactile).
- Mise à jour plus fiable : le jeu redemande toujours ses fichiers au serveur (le cache de GitHub Pages pouvait garder l'ancienne version 10 minutes) et se recharge quand une nouvelle version arrive au menu.

## 19.4 — Tactile automatique
- Les boutons tactiles apparaissent dès qu'un doigt touche l'écran pendant la partie, même si la carte du joueur est restée sur « Clavier » (certains téléphones, Samsung notamment, se déclarent « souris + tactile » et n'étaient pas reconnus).
- Le joueur au tactile peut aussi utiliser ses touches de clavier ; sur tout appareil tactile, le joueur 1 démarre en « Tactile ».

## 19.3 — Téléphones et tablettes
- Sur un téléphone ou une tablette sans souris, le joueur 1 joue au doigt par défaut (sa carte de préparation permet de changer).
- L'écran est utilisé en entier : plus de marges, la vue s'élargit selon la forme de l'écran (fini les bandes noires) ; au-delà des bords de la carte, le fond est prolongé.
- Sur petit écran, la caméra zoome davantage quand les joueurs sont proches : personnages et plateformes plus lisibles.

## 19.2 — Écran d'accueil et QR codes
- « 📲 Installer » (menu) : ajoute le jeu à l'écran d'accueil — vraie installation sur Android et ordinateur, explication pas à pas sur iPhone ; bandeau discret sur téléphone (« Plus tard » le cache 30 jours). Le jeu s'ouvre en plein écran, à l'horizontale, et se relance sans connexion.
- « ▦ QR code » (menu) : QR code du site, à télécharger en image, copier ou partager.
- Salon en ligne : bouton « QR code » pour rejoindre la partie en scannant le téléphone.

## 19.1 — Jeu en ligne (décembre 2026)
- Bouton « En ligne » : créer un salon (code de 5 lettres ou lien à partager) ou le rejoindre ; jusqu'à 4 joueurs, bots pour compléter.
- Tous les modes et toutes les cartes se jouent en ligne ; chacun sur son appareil (clavier flèches ou ZQSD, manette, tactile).
- L'hôte fait tourner la partie ; chaque invité voit son personnage répondre tout de suite (prédiction), recalé en douceur sur l'hôte.
- Un joueur qui part est remplacé par un bot ; l'hôte relance ou ramène tout le monde au salon.
- Outil : `tools/online_test.py` (hôte + invité dans deux onglets, retard réseau simulé).
- Menu : boutons « En ligne » et « Suivant » sous la carte ; le menu tient en entier sur l’écran (il était coupé en haut et en bas).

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
