# Bots existants pour Universal Paperclips

*Maintainer's working notes, in French: survey of the existing bots for the game.*

> Relevé du 01/12/2026 (conversation du projet claude.ai « Paperclips », versé ici pour être lu hors de cette conversation). Code lu à la source : dépôts clonés, paquet publié de paperclips-pilot dépaqueté. Les temps mesurés sont dans `dev/mesures.md`, les autres ressources (routes, TAS, agent PCIA, communautés) dans `dev/etudes/ressources-du-jeu.md`.

| Outil | Forme | Date | Couverture | Verdict |
|---|---|---|---|---|
| [paperclips-pilot](https://addons.mozilla.org/en-CA/firefox/addon/paperclips-pilot) (Christophe) | Extension Firefox, Elm compilé, licence MIT ; ajoute des colonnes à l'interface | v1.0.3, 11/07/2025 ; 8 utilisateurs | Les trois phases (commandes trouvées dans le code compilé), vue de débogage, instantanés, journal d'actions | Le plus complet et le plus récent. Son dépôt source (foss.heptapod.net) a résisté (protection anti-robot) : seul le paquet publié a été lu. Mesuré au simulateur (`sim/run-pilot.js`, sous jsdom) : arrêté à 1 h de jeu, encore en phase 1 (1.85e8 trombones) ; sous jsdom ≈ 1 h de calcul par heure de jeu. |
| [marclitchfield/paperclips-auto](https://github.com/marclitchfield/paperclips-auto) | « Moteur de règles rudimentaire » qui lit l'affichage, 516 lignes | dernier commit 28/09/2019 ; 12 ★ | Les trois phases, pourcentages fixes | Finit la partie au simulateur : **6:09:46** (graine 1). Le README prévient qu'une mise à jour du jeu peut le casser. |
| [metanomial clipbot v16](https://gist.github.com/metanomial/2b94e34bd1ced23d0cea7196470a951d) | Gist, boucle toutes les 100 ms, une action par tick | 04/2019 | Phase 1 seulement | Règles de marge, de fil, processeurs/mémoire à 0.6. |
| [joffrey-bion/universal-paperclips-bot](https://github.com/joffrey-bion/universal-paperclips-bot) | Kotlin compilé en JS, petits bots indépendants | 07/2022 | Début de partie | Utilitaire. |
| [masonelmore/universal-paperclips-bot](https://github.com/masonelmore/universal-paperclips-bot) | JS, quatre règles | 11/2025 | Début de partie | Squelette. |
| [mmalahe/upb](https://github.com/mmalahe/upb) | Python, apprentissage par renforcement | 01/2018 | — | Idée reprise : faire tourner le jeu hors navigateur, plus vite que le temps réel (d'où `sim/`). |
| Gists cowboy, bricef, GeekyDeaks | Console | 2017-2024 | Boutons, clic quantique | Utilitaires. |

## Constats

- Aucun outil lu ne fait de conseil expliqué : tous sont des pilotes à seuils fixes.
- Aucun ne calcule le prix optimal (le plus haut auquel les ventes absorbent la production) ni ne choisit la stratégie de tournoi après avoir vu les scores (le jeu ne la lit qu'à la fin, dans `declareWinner`).
- Le bot le plus abouti hors de cette liste est le TAS d'AndreasHoffmann2, sans licence : idées seulement (PC-19, `ressources-du-jeu.md`).
