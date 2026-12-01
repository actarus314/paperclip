# Paperclips — contexte

*Maintainer's working notes, in French (knowledge, decisions, state, pitfalls). The open items are in `dev/AVANCEMENT.md`.*

Bot de conseil et de clics automatiques pour Universal Paperclips (Frank Lantz, https://www.decisionproblem.com/paperclips/index2.html), pour Romain. Mis à jour le 01/12/2026, avant la première étiquette.

## Savoir

- Code du jeu, mécanismes et formules (prix, demande, fil, tournois, quantique, investissements, sondes) : jeu téléchargé par `game/fetch.sh`, version fixée par `game/checksums.sha256` (01/12) ; vérifié 01/12/2026
- Bots existants (paperclips-pilot, marclitchfield/paperclips-auto, metanomial, joffrey-bion, masonelmore, mmalahe/upb) : comparatif et verdicts : `dev/etudes/bots-existants.md` (01/12) ; vérifié 01/12/2026
- Ressources autour du jeu (routes de speedrun, tableur de JJ, TAS de Hoffmann, agent PCIA, formules teemo.dev, diff 2017 → v3, graphe sleepymurph, communautés) : `dev/etudes/ressources-du-jeu.md` (01/12) ; vérifié 01/12/2026
- Temps mesurés des bots (étalon, phases, réglages essayés) : `dev/mesures.md` (01/12) ; vérifié 01/12/2026
- Simulateur hors navigateur, page factice, parité avec jsdom : `sim/sim.js`, `sim/lightdom.js`, `sim/parity.js` (01/12) ; vérifié 01/12/2026

## Décisions

- 01/12/2026, Romain : un même outil fait Conseil et Auto ; chaque module (prix, fil, production, calcul, projets, tournois, investissements, Terre, essaim, sondes, combat, fin) a trois positions : Arrêt / Conseil / Auto.
- 01/12/2026, Romain : les fonctions de triche du jeu sont permises. Usage retenu : déblocage ciblé — le bot joue normalement et ne triche que pour franchir les attentes longues, chaque usage affiché dans le panneau, réglable par module. Les triches servent aussi aux tests (atteindre une phase vite).
- 01/12/2026, Claude : forme d'exécution dans le navigateur, un script utilisateur Tampermonkey qui lit les variables globales du jeu et clique ses boutons (même forme que Taxe au Giga).
- 01/12/2026, Claude : le jeu n'est pas redistribué dans le dépôt ; il se télécharge et se contrôle par empreinte, ce qui signale aussi une mise à jour du jeu en ligne.
- 01/12/2026, Romain : dépôt GitHub public `actarus314/paperclip`, licence MIT, objets git en SHA-1 (SHA-256 en Preview chez GitHub, sans gain ici, `passation.sh` suppose 40 caractères).
- 01/12/2026, Romain : dépôt public, donc tout en anglais (code, commentaires, noms de fichiers, README, `CLAUDE.md`, messages de commit) sauf `dev/`, en français avec un en-tête anglais, comme actarus314/awesome-lego. Les commits antérieurs, en français, ne sont pas réécrits.
- 01/12/2026, Romain : mises à jour des dépendances par Renovate, pas par Dependabot ; les alertes de vulnérabilité de GitHub restent actives, Renovate s'en sert pour ses demandes de sécurité.
- 01/12/2026, Romain : Claude Code (mode projet par coordinateur) lit les skills de claude.ai mais pas la mémoire du compte ni les conversations ; tout ce dont le projet a besoin vit dans le dépôt, la mémoire du projet ou les machines de Romain. Les mesures brutes et les instantanés sont versés dans `dev/mesures/`.
- 01/12/2026, Romain : Claude Code reste sur le Mac (M1 Pro, 10 cœurs) ; seuls des calculs précis et ciblés partent sur le NUC (i9-13900K, 24 cœurs, 32 fils, 62 Go) par SSH, dans des conteneurs Docker éphémères, sans rien installer côté Claude sur le NUC ni y mettre d'identifiant GitHub. Le portable, bruyant et en veille sous charge longue, ne fait que les calculs courts. Mise en route : lot N1.
- 01/12/2026, Claude : étalon fixe de la qualité du pilote = nombre de ticks de jeu jusqu'à la fin, mesuré à graine fixe dans le simulateur, compté séparément avec et sans triche.

## État

- Simulateur : ≈ 190× le temps réel en phases 1-2, bien moins dans l'espace (animation des batailles) ; hasard à graine fixe ; parité exacte avec jsdom (274 variables, 139 textes affichés, 300 s, conduite par les boutons). Instantanés de partie par la sauvegarde du jeu (`sim/snapshot.js`), fidèles à quelques compteurs près.
- Bot (`bot/core.js`, script utilisateur `bot/paperclip.user.js` construit par `bot/build.js`, Alt+P) : finit la partie sans triche, 30 actions/s : 4:11 (graine 2), 4:43 (graine 1) ; marclitchfield 6:09. Panneau et mode Conseil : pas encore (PC-25). Jamais essayé dans un vrai navigateur (PC-27).
- Intégration continue : parité, script à jour, essai du bot 30 min ; veille hebdomadaire du jeu en ligne.

## Pièges

- Phase 2 : seules les usines font des trombones, et les trombones paient tout : la première usine (100 millions) avant tout achat, sinon la partie se fige ; sans fermes, rien ne produit.
- Boutons d'achat groupé (×10, ×100, ×1000) : ils achètent tant que les trombones le permettent, sans réserve, et les prix groupés affichés peuvent être périmés ; le bot calcule le prix lui-même.
- L'exploration spatiale coûte 5 octillions de trombones sur les 6 que contient la Terre : toute dépense de phase 2 doit laisser cette réserve.
- Phase 3 : l'honneur ne s'accumule qu'après « Name the Battles » (225 000 de créativité) ; sans points de combat, les batailles sont perdues et les sondes plafonnent ; une guerre perdue peut tuer toutes les sondes, qui doivent alors être relancées.
- Phase 1 : le clic sur l'ordinateur quantique rapporte même au plafond de mémoire (opérations temporaires) ; une réserve de trésorerie calquée sur le prochain marketing (exponentiel) bloquait tout investissement.

- Un fil du projet claude.ai lancé sur une machine de Romain (Remote Control) part avec les instructions du projet mais sans ses fichiers de mémoire (doc Claude Code, lue le 01/12/2026) : rien de nécessaire ne doit vivre seulement dans la mémoire du projet.
- Réglages du dépôt GitHub : le relais git de la session les lit mais refuse de les écrire ; ils se font dans le Chrome de Romain, et une règle de dépôt demande sa passkey (01/12/2026).

- Le jeu lit des éléments de la page comme variables globales (accès nommé du navigateur, par exemple `btnLowerProbeHaz`) : la page factice le reproduit (`sim/lightdom.js`).
- Plusieurs attributs `id` de `index2.html` ne sont pas entre guillemets.
- Une exception dans la boucle principale du jeu saute la suite du tick sans arrêter le jeu : une erreur muette fausse la partie ; le simulateur les relève dans `errors`.
- `cheatHypno` ne fait que clignoter le bandeau « Release » ; le passage en phase 2 est l'effet d'un projet (`projects.js` ligne 729 dans la version étudiée), l'entrée dans l'espace aussi (ligne 1128).
- L'animation du combat (`combat.js`, minuterie de 16 ms) tourne toute la partie ; le simulateur la saute tant que `spaceFlag` vaut 0.
- Un onglet caché est bridé par le navigateur (minuteries une fois par seconde, une fois par minute après 5 minutes) et le jeu avance par ticks : onglet caché = jeu ralenti.
