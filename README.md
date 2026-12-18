# Loup de mer

Jeu de plateforme 2D à plusieurs sur le même écran : 2 à 6 joueurs au clavier, à la manette, au doigt ou en ligne, avec des bots si on est seul.

**Modes** : Loup (L'Épave, Les Favelas), Épervier, Drapeau, Parcours (chat et souris), Zone (Le Volcan), Dropper (La Fosse). Partie simple ou tournoi.

**Contrôles**
- Clavier : J1 ← ↑ →, J2 Q Z D (A W D en QWERTY), J3 J I L, J4 F T H. Échap pour la pause.
- Manette : sur l'écran de préparation, A pour prendre la manette ; stick ou croix pour bouger, A pour sauter, Start pour lancer ou mettre en pause.
- Tactile : sur l'écran de préparation, chaque joueur choisit Clavier, Manette ou Tactile sur sa carte ; flèches en bas à gauche, saut en bas à droite.
- F3 : informations de débogage.

**Sur l'écran d'accueil** : bouton « 📲 Installer » du menu (et « ▦ QR code » pour ouvrir le site sur un téléphone).

**En ligne** : bouton « 🌐 En ligne » du menu. Un joueur crée un salon et partage le code (ou le lien) ; les autres le rejoignent depuis leur ordinateur, téléphone ou tablette. L'hôte choisit le mode, la carte et les bots, puis lance.

## Pour développer

Voir [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (organisation du code, ajouter un mode ou une carte, outils) et [CHANGELOG.md](CHANGELOG.md).

```sh
python3 -m http.server 8000   # puis http://localhost:8000
sh tools/check.sh             # vérifications avant de publier
```
