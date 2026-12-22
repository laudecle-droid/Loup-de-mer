# Comptes, ligues et administration : mise en route

Le site marche sans comptes. Ils s'activent quand `src/account/config.js` contient l'adresse et la clé publique du projet Supabase.

## 1. Créer le projet Supabase

1. Sur [supabase.com](https://supabase.com) : **New project**, nom `loup-de-mer`, région **Europe (Paris)**. Garde le mot de passe de la base quelque part, il ne sert pas au site.
2. Offre gratuite : 2 projets au plus (L'école des élèves en occupe un). Un projet gratuit sans aucune visite pendant une semaine se met en pause ; on le relance d'un clic depuis le tableau de bord.

## 2. Préparer la base

1. **SQL Editor → New query** : colle tout le contenu de `supabase/1-schema.sql`, puis **Run**. Il doit répondre *Success*. Le script peut être relancé sans rien effacer, par exemple après une mise à jour.
2. Plus tard, une fois ton compte créé sur le site : nouvelle requête avec `supabase/2-admin.sql`, en mettant **ton adresse e-mail** à la place de `TON-ADRESSE@exemple.fr`, puis **Run**. La dernière ligne doit afficher ton pseudo avec le rôle `admin`.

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
- **Points** : calculés par le serveur à la fin de chaque partie, y compris seul contre des bots.
  - Une partie rapporte 1,5 point par minute (6 minutes au plus), plus 12 × la réussite × (0,5 + la force des adversaires).
  - La réussite vaut 1 pour le gagnant et 0 pour le dernier. Un humain compte 1, un bot de 0,25 (Débutant) à 1 (Impossible).
  - Plafond de 40 points par partie et de 300 par jour, réglables dans l'administration.
  - Anti-triche : une partie annoncée plus longue que le temps écoulé depuis la précédente ne compte pas. Une partie de moins de 30 s non plus.
- **Ligues** : semaine (lundi → dimanche) et mois, à l'heure de Paris, tous modes ou un seul.
  - On y voit le podium, la suite du classement et le gagnant de la période précédente.
  - Chacun peut choisir de ne pas y figurer.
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
