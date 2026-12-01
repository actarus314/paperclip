# Paperclips — contexte

*Maintainer's working notes, in French (knowledge, decisions, state, pitfalls). The open items are in `dev/AVANCEMENT.md`.*

Bot de conseil et de clics automatiques pour Universal Paperclips (Frank Lantz, https://www.decisionproblem.com/paperclips/index2.html), pour Romain. Mis à jour le 01/12/2026, avant la première étiquette.

## Savoir

- Code du jeu, mécanismes et formules (prix, demande, fil, tournois, quantique, investissements, sondes) : jeu téléchargé par `game/fetch.sh`, version fixée par `game/checksums.sha256` (01/12) ; vérifié 01/12/2026
- Bots existants (paperclips-pilot, marclitchfield/paperclips-auto, metanomial, joffrey-bion, masonelmore, mmalahe/upb) : comparatif dans la première réponse de la conversation du 01/12/2026 (projet claude.ai « Paperclips ») ; vérifié 01/12/2026
- Ressources autour du jeu (routes de speedrun, tableur de JJ, TAS de Hoffmann, agent PCIA, formules teemo.dev, diff 2017 → v3, graphe sleepymurph, communautés) : `dev/etudes/ressources-du-jeu.md` (01/12) ; vérifié 01/12/2026
- Simulateur hors navigateur, page factice, parité avec jsdom : `sim/sim.js`, `sim/lightdom.js`, `sim/parity.js` (01/12) ; vérifié 01/12/2026

## Décisions

- 01/12/2026, Romain : un même outil fait Conseil et Auto ; chaque module (prix, fil, production, calcul, projets, tournois, investissements, Terre, essaim, sondes, combat, fin) a trois positions : Arrêt / Conseil / Auto.
- 01/12/2026, Romain : les fonctions de triche du jeu sont permises. Usage retenu : déblocage ciblé — le bot joue normalement et ne triche que pour franchir les attentes longues, chaque usage affiché dans le panneau, réglable par module. Les triches servent aussi aux tests (atteindre une phase vite).
- 01/12/2026, Claude : forme d'exécution dans le navigateur, un script utilisateur Tampermonkey qui lit les variables globales du jeu et clique ses boutons (même forme que Taxe au Giga).
- 01/12/2026, Claude : le jeu n'est pas redistribué dans le dépôt ; il se télécharge et se contrôle par empreinte, ce qui signale aussi une mise à jour du jeu en ligne.
- 01/12/2026, Romain : dépôt GitHub public `actarus314/paperclip`, licence MIT, objets git en SHA-1 (SHA-256 en Preview chez GitHub, sans gain ici, `passation.sh` suppose 40 caractères).
- 01/12/2026, Romain : dépôt public, donc tout en anglais (code, commentaires, noms de fichiers, README, `CLAUDE.md`, messages de commit) sauf `dev/`, en français avec un en-tête anglais, comme actarus314/awesome-lego. Les commits antérieurs, en français, ne sont pas réécrits.
- 01/12/2026, Romain : mises à jour des dépendances par Renovate, pas par Dependabot ; les alertes de vulnérabilité de GitHub restent actives, Renovate s'en sert pour ses demandes de sécurité.
- 01/12/2026, Claude : étalon fixe de la qualité du pilote = nombre de ticks de jeu jusqu'à la fin, mesuré à graine fixe dans le simulateur, compté séparément avec et sans triche.

## État

- Simulateur : tourne la partie à ≈ 190× le temps réel (120 s de jeu en ≈ 0,6 s), hasard à graine fixe, parité exacte avec jsdom sur 274 variables numériques après 300 s de jeu (graine 7, conduite de début de partie). Parité non vérifiée au-delà de la phase 1 (projets, essaim, sondes, combat).
- Bot : rien d'écrit.

## Pièges

- Réglages du dépôt GitHub : le relais git de la session les lit mais refuse de les écrire ; ils se font dans le Chrome de Romain, et une règle de dépôt demande sa passkey (01/12/2026).

- Le jeu lit des éléments de la page comme variables globales (accès nommé du navigateur, par exemple `btnLowerProbeHaz`) : la page factice le reproduit (`sim/lightdom.js`).
- Plusieurs attributs `id` de `index2.html` ne sont pas entre guillemets.
- Une exception dans la boucle principale du jeu saute la suite du tick sans arrêter le jeu : une erreur muette fausse la partie ; le simulateur les relève dans `errors`.
- `cheatHypno` ne fait que clignoter le bandeau « Release » ; le passage en phase 2 est l'effet d'un projet (`projects.js` ligne 729 dans la version étudiée), l'entrée dans l'espace aussi (ligne 1128).
- L'animation du combat (`combat.js`, minuterie de 16 ms) tourne toute la partie ; le simulateur la saute tant que `spaceFlag` vaut 0.
- Un onglet caché est bridé par le navigateur (minuteries une fois par seconde, une fois par minute après 5 minutes) et le jeu avance par ticks : onglet caché = jeu ralenti.
