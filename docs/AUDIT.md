# Audit de la saison 1 (24 décembre 2026, versions 28.0 et 28.1)

Tout se relance avec `sh tools/check.sh` (environ 20 minutes, PostgreSQL local nécessaire pour la base).

## Plan et résultats

| Quoi | Comment | Résultat |
|---|---|---|
| Tous les modes et toutes les cartes, du lancement à la fin | `smoke.py`, captures des neuf cartes | vert |
| Tous les formats d'écran, rien qui dépasse ou se chevauche | `formats_test.py` | vert |
| Bots : ils bougent, ne restent pas plantés | `bench_bots.py`, `epervier_test.py` | vert |
| Jeu en ligne : positions, fin de partie, page rechargée | `online_test.py` | vert, 0 px d'écart |
| Six joueurs en ligne, un par page, 90 ms de retard | `six_test.py` | vert, 23 px d'écart au plus hors Dropper, 55 à 115 ko/s envoyés par l'hôte |
| Tournoi, spectateurs, choix de carte, joueurs locaux en ligne | `tour_test.py`, `watch_test.py`, `picker_test.py`, `locals_test.py` | vert |
| Serveur de mise en relation en panne | `reseau_test.py` | vert (secours par Supabase simulé) |
| Messages piégés par un autre joueur | `attaque_test.py` | **faille trouvée et corrigée** (points et couleurs du tournoi) |
| Points : durées, scores et adversaires inventés | `cheat_test.py` | vert |
| Comptes, pass, boutique, coffres, défis, cadeaux | `accounts_test.py`, `season_test.py`, `season_ui_test.py` | vert |
| Base : droits de chaque fonction et table, demandes simultanées | `secu_test.py` | vert ; droits inutiles retirés |
| Hors connexion | site ouvert une fois, puis réseau coupé | **corrigé** : une visite suffit |
| Performances | temps de calcul par image, sans carte graphique | environ 1 ms par image ; 48 à 59 images/s |
| Mémoire | douze parties de suite | stable (8 Mo) |
| Sons et musiques | lecture complète, niveaux mesurés | tous lisibles, niveaux homogènes |

## Ce que cet audit ne peut pas dire

- Rien n'a été essayé sur un vrai téléphone, ni à l'écoute.
- La base testée est une copie locale : il faut relancer les scripts SQL sur la vraie (voir `A-FAIRE.md`).
- Le vrai serveur PeerJS et le vrai Supabase ne sont pas joignables depuis l'atelier : le secours a été vérifié avec un faux Supabase.
