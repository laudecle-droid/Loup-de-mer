# Comptes, ligues et administration : mise en route

Le site marche sans comptes. Ils s'activent quand `src/account/config.js` contient l'adresse et la clé publique du projet Supabase.

## 1. Créer le projet Supabase

1. Sur [supabase.com](https://supabase.com) : **New project**, nom `loup-de-mer`, région **Europe (Paris)**. Garde le mot de passe de la base quelque part, il ne sert pas au site.
2. Offre gratuite : 2 projets au plus (L'école des élèves en occupe un). Un projet gratuit sans aucune visite pendant une semaine se met en pause ; on le relance d'un clic depuis le tableau de bord.

## 2. Préparer la base

1. **SQL Editor → New query** : colle tout le contenu de `supabase/1-schema.sql`, puis **Run**. Il doit répondre *Success*. Le script peut être relancé sans rien effacer, par exemple après une mise à jour.
2. Même chose avec `supabase/3-saisons.sql` (casier, pass, boutique, coraux). Tant qu'il n'est pas lancé, ces pages restent cachées. Il est relançable lui aussi, à refaire si le catalogue change (`node tools/gen_items.mjs` le met à jour).
3. Puis `supabase/4-defis.sql` (défis de la semaine, cadeaux entre amis).
4. Plus tard, une fois ton compte créé sur le site : nouvelle requête avec `supabase/2-admin.sql`, en mettant **ton adresse e-mail** à la place de `TON-ADRESSE@exemple.fr`, puis **Run**. La dernière ligne doit afficher ton pseudo avec le rôle `admin`.

## 3. Connexion par e-mail

1. **Authentication → Sign In / Providers → Email** : activé, avec **Confirm email** coché (comme L'école).
2. **Authentication → URL Configuration** :
   - *Site URL* : `https://laudecle-droid.github.io/Loup-de-mer/`
   - *Redirect URLs* : ajouter `https://laudecle-droid.github.io/Loup-de-mer/**`
3. **E-mails** : le service d'envoi fourni par Supabase n'envoie que quelques e-mails par heure. Pour de vrais joueurs, renseigne un serveur d'envoi dans **Authentication → Emails → SMTP Settings**. Tu peux reprendre celui de L'école des élèves.
4. Facultatif, dans **Authentication → Emails → Templates**, le modèle *Confirm signup* en français :
   - Objet : `Confirme ton compte Loup de mer`
   - Texte : `<h2>Bienvenue dans Loup de mer !</h2><p>Clique pour confirmer ton adresse :</p><p><a href="{{ .ConfirmationURL }}">Confirmer mon compte</a></p>`

## 4. « Se connecter avec Google »

Comme pour L'école, mais avec un projet Google à part : l'écran de Google affichera alors « Loup de mer ».

1. Sur [console.cloud.google.com](https://console.cloud.google.com), ouvre le sélecteur de projet en haut, puis **Nouveau projet**, nommé `Loup de mer`.
2. Menu **Google Auth Platform** (ou *API et services → Écran de consentement OAuth*) :
   - **Branding** : nom de l'application `Loup de mer`, ton e-mail d'assistance ;
   - **Audience** : *Externe*, puis **Publier l'application** (*En production*), sinon seuls les testeurs peuvent se connecter.
3. **Clients → Créer un client** → type **Application Web** :
   - *Origines JavaScript autorisées* : `https://laudecle-droid.github.io` ;
   - *URI de redirection autorisés* : la **Callback URL** que Supabase affiche dans **Authentication → Sign In / Providers → Google**. Elle a la forme `https://xxxxxxxx.supabase.co/auth/v1/callback`.
4. Google affiche un **ID client** et un **code secret**. Colle-les dans Supabase (**Authentication → Sign In / Providers → Google**), active **Enable Sign in with Google**, puis **Save**.

## 5. Brancher le site

**Project Settings → API Keys** : l'adresse du projet (`https://xxxxxxxx.supabase.co`) et la clé **Publishable** (`sb_publishable_…`) vont dans `src/account/config.js`.

Cette clé est faite pour être visible dans le code du site : ce sont les règles de la base qui protègent les données. **Ne donne jamais la clé secrète** (`sb_secret_…`, ou l'ancienne `service_role`).

## Ce que fait le système

- **Invité** : le jeu reste entièrement jouable sans compte. À la première visite, un accueil propose *Créer un compte*, *Se connecter* ou *Jouer en invité*. Le choix est retenu sur l'appareil, et le bouton 👤 permet de se connecter plus tard. En invité, rien n'est gardé sur un compte : ni points, ni progression, ni casier, ni cartes créées. La partie compte quand même dans les statistiques du site, sans rien qui permette de savoir qui a joué. Dans le code, `ACC.canSave` dit si l'on peut enregistrer quelque chose sur le compte : les fonctions à venir (casier, cartes créatives…) doivent s'en servir.

- **Compte** : e-mail et mot de passe (adresse à confirmer) ou Google. Il faut avoir 15 ans ou plus et accepter les conditions.
  - Le pseudo fait 3 à 13 caractères. Il est unique : « Clément », « clement » et « Clé-ment » comptent comme le même pseudo.
  - On peut supprimer son compte depuis sa fiche.
- **Même écran, chacun son compte** : sur l'écran « Préparez-vous ! », chaque place humaine propose « Jouer avec mon compte ».
  - Le joueur ouvre sa fiche sur son propre téléphone, touche « Jouer sur l'écran d'un ami », et tape sur sa place le code à 6 chiffres affiché (valable 10 minutes).
  - Ses points vont sur son compte et son pseudo s'affiche à sa place. Son téléphone reste connecté, et ça marche aussi avec un compte Google.
  - La place reste valable 12 heures. J1 est le compte connecté sur l'écran de jeu, s'il y en a un.
- **Un seul appareil** : se connecter ailleurs déconnecte le précédent. Il le voit dans les 30 secondes, ou dès qu'on revient sur sa page.
- **Points** (barème 26.0, expliqué dans l'écran Ligues, réglable dans l'administration : colonne `bar` de `league_settings`, valeurs par défaut dans `ldm_bar()`) : calculés par le serveur à la fin de chaque partie (`ldm_score`), y compris seul contre des bots.
  - Loup : + 3 par touche, + 5 si on n'est pas loup à la fin, jusqu'à + 10 selon la place (le temps passé en loup ne rapporte rien en lui-même).
  - Épervier : + 3 par prise pour tout épervier (un oiseau attrapé qui chasse à son tour y a droit) ; épervier du début + 10 si tout le monde est pris en une manche (1 de moins par manche) ; oiseaux + 2,5 au premier nid rejoint, puis + 0,5 de plus à chaque nid.
  - Déneigeuse chronométrée (1, 2 ou 3 min) : + 5 pour une partie finie, + 5 par tonne, jusqu'à + 6 selon la place. En balade : `snow_dig`, 1 point tous les 100 kg, 120 par jour.
  - Drapeau : score ÷ 4, + 5 avec le drapeau à la fin, + 5 au meilleur score. Zone × 0,7, Dropper × 0,4 (`mode_mult`). Zone : + 3 par touche, jusqu'à + 10 selon la place, + 5 au vainqueur. Dropper : 18 × (part des joueurs battus)², donc le premier gagne nettement plus que le deuxième, + 5 à l'arrivée. Parcours : le chat part de 10 et perd 1 point toutes les 5 s, la souris gagne ce qu'il perd ; + 10 à la souris qui rapporte la perle.
  - Au-delà de la limite de parties par heure, une partie rapporte 0 point mais compte quand même pour les défis.
  - Records du Dropper : table `records`, écrite par `finish_game` si le temps est possible et colle à l'horloge du serveur ; lue par `map_records`.
  - Puis × force moyenne des adversaires (compte 1, joueur sans compte 0,5, bot de 0,25 à 1) × nombre de joueurs (+ 10 % par joueur au-delà de 2).
  - Tournoi (`close_tour`, appelé à « Terminer le tournoi », dès 3 manches ; calcul dans `ldm_tour`, modes mélangés, chacun avec son multiplicateur) : + 5 à ceux qui ont joué au moins la moitié des manches dont la dernière, + 10 au vainqueur (× 1,2 en 5 manches, × 1,5 en 7). Le serveur refait le classement à partir des points de ligue de chaque manche enregistrée ; les bots n'y comptent que s'il y a un seul joueur.
  - Les chiffres envoyés par le jeu (`mode.stats`) sont bornés par la durée mesurée et le nombre d'adversaires.
  - Plafonds (vus de l'admin seulement) : 100 par partie, 2000 par jour, dont 800 en parties « non vérifiées » ; 20 parties comptées par heure ; une partie dure au moins 15 s (8 s au Parcours, 4 s à l'Épervier : tout le monde peut être pris d'un coup).
- **Anti-triche** : le jeu n'annonce plus ses points ni sa durée.
  - Au début de la partie, le serveur ouvre un ticket (`start_game`) : mode, carte et adversaires sont fixés, l'heure de départ est la sienne. Un compte n'a qu'une partie ouverte à la fois.
  - En ligne, chaque invité avec compte s'inscrit sur le ticket de l'hôte (`join_game`) ; sur un même écran, les places J2, J3… sont inscrites par l'écran (`seat_game`).
  - À la fin, celui qui a ouvert le ticket envoie le classement (`finish_game`) ; le serveur mesure la durée et calcule les points de tous les inscrits.
  - En ligne, chaque invité renvoie le classement reçu de l'hôte (`confirm_game`). S'ils diffèrent, la partie est annulée pour tous et signalée dans le journal de l'administrateur (« dispute »).
  - Une partie est « vérifiée » quand elle se joue en ligne avec au moins deux comptes sur deux appareils.
- **Suggestions** : depuis ⚙️ Paramètres → « Faire une suggestion » (idée, bug, carte, autre), avec ou sans compte. L'administrateur les lit dans l'onglet 💡 Suggestions, répond et clique « Traiter » : le joueur, s'il a un compte, reçoit une notification dans le jeu avec la réponse (dans les 30 secondes s'il joue).
- **Ligues** : semaine (lundi → dimanche) et mois, à l'heure de Paris, tous modes ou un seul.
  - On y voit le podium, la suite du classement et le gagnant de la période précédente.
  - Chacun peut choisir de ne pas y figurer.
- **Amis** (onglet 👥 Amis) : on ajoute un ami par son pseudo, il accepte ou refuse.
  - Entre amis acceptés seulement : on voit qui est en ligne, dans un salon ou en partie ; « Rejoindre » entre dans son salon, « Inviter » lui envoie une notification dans le jeu.
  - Tout passe par des fonctions du serveur (`friend_add`, `friend_answer`, `friend_remove`, `friend_invite`, `friends_sync`) ; les tables `friendships`, `presence`, `invites` ne sont pas lisibles directement. Les essais sont limités pour qu'on ne puisse pas deviner les pseudos à la chaîne.
  - Tant que `1-schema.sql` n'a pas été relancé, l'onglet le dit et le code de salon marche normalement.
- **Compte privé** (colonne `private`, `set_private`) : le joueur est classé mais `league_board` n'envoie pas son pseudo, sauf à lui et à l'administrateur. Ses amis continuent de le voir dans leur liste.
- **Administration** (bouton dans ta fiche) :
  - statistiques du site et de chaque mode ;
  - joueurs : avertir, suspendre ou lever une suspension, imposer ou remettre à zéro un pseudo, écarter des ligues, corriger ou effacer des points ;
  - réglages des ligues ;
  - pseudos interdits, avec la liste des pseudos existants qui tombent dessus ;
  - demandes de réexamen.
- **Pseudos interdits** : le serveur les refuse aussi, même si quelqu'un passe à côté du site.
  - La recherche ignore les majuscules, les accents, les espaces et les chiffres déguisés (c0nn4rd = connard).
  - « Mot seul » sert aux mots courts : « con » est interdit, « bacon » est permis.

## Tester sans Supabase

`python3 tools/accounts_test.py` (lancé aussi par `tools/check.sh`) imite Supabase et fait tout passer par un PostgreSQL local qui porte le vrai script. Il teste l'inscription, les points, l'anti-triche, les ligues, l'appareil unique, l'administration, la suspension et le réexamen.
