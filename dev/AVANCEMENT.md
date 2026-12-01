# Paperclips — registre d'avancement

*Maintainer's working notes, in French: what is left to do, check, decide or watch.*

Seule liste de ce qui reste à faire, à vérifier, à décider ou à surveiller. Une ligne ne disparaît jamais : elle se clôt (`fait`, `abandonné : raison`, `fusionné → ID`). Priorités : P0 sécurité ou perte, P1 fausse un résultat ou une décision, P2 fiabilité, P3 confort, P4 à l'occasion, V veille.

## Carte des fichiers

| Fichier | Rôle |
|---|---|
| `CLAUDE.md` | source : ce qu'est le dépôt, marche de reprise |
| `README.md`, `LICENSE` | source : présentation publique, licence MIT |
| `.gitignore` | source : le jeu et `node_modules/` hors du dépôt |
| `renovate.json` | source : réglages de Renovate |
| `.github/workflows/` | source : intégration continue (`tests.yml`) et veille du jeu en ligne (`watch.yml`) |
| `passation.conf`, `dev/outils/` | source : configuration et outils de passation (copies de la skill outils-versionnement) |
| `dev/AVANCEMENT-clos.md` | archive : lignes closes du registre |
| `dev/lots/` | détail : cahiers des lots |
| `dev/etudes/` | détail : études (ressources du jeu, bots existants) |
| `dev/mesures.md` | preuve : temps mesurés des bots au simulateur |
| `dev/mesures/` | preuve : journaux bruts, résultats JSON, recherche de réglages, instantanés de partie et script de relevé des mesures |
| `dev/contexte.md` | source : savoir, décisions, état, pièges |
| `dev/AVANCEMENT.md` | source : ce qui reste |
| `game/fetch.sh`, `game/checksums.sha256` | source : version du jeu étudiée |
| `sim/` | source : simulateur, contrôle de parité, banc des bots (`run-bot.js`, `run-pilot.js`), trace (`trace.js`), recherche de réglages (`tune.js`), chronos de phase (`p1time.js`, `p3run.js`), instantanés (`snapshot.js`), anticipation par simulation (`run-mpc.js`) |
| `bot/` | source : le pilote (`core.js`), sa version (`version.json`), le script utilisateur construit (`paperclip.user.js`, par `build.js`) |

## Lots

| Lot | Items | Type et relecture | Fichiers possédés | Prérequis | Statut |
|---|---|---|---|---|---|
| N1 | PC-28 | outillage ; contrôle par commandes (parité, banc, essai de `tools/remote.sh`), relecture du cahier suivant en contexte neuf | `tools/`, `dev/mesures.md`, `dev/mesures/`, `dev/lots/` | Romain : dépôt et gitleaks sur le Mac, sessions locales permises dans Claude Desktop, accès SSH au Docker du NUC (cahier, Prérequis) | préparé : `dev/lots/N1-nuc.md` |

## Lignes

| ID | Prio | Nature | Ligne | Exécutant | Lot | Statut |
|---|---|---|---|---|---|---|
| PC-1 | P2 | outillage | Dépôt GitHub public actarus314/paperclip (licence MIT, SHA-1) et ses réglages, puis outils de passation (`passation.sh`, `passation.conf`, journal des versions) | Claude ; Romain pour la passkey | — | ouvert : dépôt créé et réglé le 01/12, vérifié par l'API (alertes de vulnérabilité et de logiciel malveillant, CodeQL, signalement privé, Renovate, règle « Protect main » contre suppression et poussée forcée, description et sujets en anglais) ; restent les outils de passation |
| PC-2 | P1 | mesure | Temps de référence des bots existants (paperclips-pilot, marclitchfield/paperclips-auto) : les faire tourner tels quels, en ticks jusqu'à la fin | Claude | — | fait 01/12/2026 : marclitchfield 6:09:46 (graine 1) ; paperclips-pilot arrêté à 1 h de jeu, trop lent sous jsdom (`dev/mesures.md`) |
| PC-3 | P1 | simulateur | Parité jsdom / page factice au-delà de la phase 1 (projets, investissements, essaim, sondes, combat), à graine fixe | Claude | — | ouvert |
| PC-4 | P1 | bot | Modules exacts de la phase 1 en Conseil : prix de vente optimal, fil, quantique, tournois (choix au dernier moment), investissements | Claude | — | en partie : prix, quantique, tournoi au dernier moment, investissements faits en Auto ; mode Conseil attend le panneau (PC-25) |
| PC-5 | P2 | bot | Passage de ces modules en Auto, mesurés dans le simulateur | Claude | — | en partie : tous les modules jouent en Auto et sont mesurés (`dev/mesures.md`) ; réglage fin à poursuivre |
| PC-6 | P2 | bot | Phase 1 heuristique : ordre des projets, processeurs/mémoire, marketing, clippers | Claude | — | en partie : projets, processeurs/mémoire par contrainte liante, machines et marketing faits ; phase 1 ≈ 75 min contre ≈ 20 min pour PCIA |
| PC-7 | P2 | bot | Phases 2 et 3 : drones, usines, énergie, essaim, sondes, combat, fin | Claude | — | en partie : phases 2 et 3 jouées jusqu'à la fin ; phase 3 ≈ 2 h 10, l'essentiel en attente d'honneur (PC-22) |
| PC-8 | P2 | bot | Triches ciblées : quand le bot triche (attentes longues), affichage de chaque usage, réglage par module | Claude | — | en partie : module de triches ciblées fait (désactivé par défaut) ; affichage de chaque usage attend le panneau (PC-25) |
| PC-9 | P3 | exécution | Partie réelle sans surveillance : onglet visible, ou navigateur dans un conteneur sur une machine toujours allumée | Claude, Romain | — | ouvert |
| PC-10 | V | veille | Mise à jour du jeu en ligne : `game/fetch.sh` sort en code 2 si une empreinte change | Claude | — | veille |
| PC-11 | P2 | dépendances | Demande de Renovate jsdom 24 → 31 (sert seulement au contrôle de parité) : la passer avec `npm run parity` vert | Claude | — | fait 01/12/2026 : jsdom 31.0.1, parité identique (commit fae043f) |
| PC-12 | P3 | méthode | Règle « dépôt public = tout en anglais sauf `dev/` » écrite seulement dans le `CLAUDE.md` d'awesome-lego et de ce dépôt : la porter dans une skill (passation, paragraphe des dépôts publics, ou audit-depot), dans les sources du dépôt harnais | Claude, Romain publie | — | ouvert : à proposer à Romain |
| PC-13 | P3 | méthode | Faits d'outil à porter dans `faits-outils.md` de la skill passation : le relais git des sessions dans le nuage refuse toute écriture de réglages d'un dépôt (« Repository settings writes are not permitted through this proxy »), même avec les droits d'administration ; la création d'une règle de dépôt demande la confirmation passkey de Romain | Claude, Romain publie | — | ouvert : avec PC-12 |
| PC-14 | P2 | outillage | Veille du jeu en ligne, reprise du conseiller Taxe au Giga (`.github/workflows/veille.yml`, `dev/veille/`) : un workflow planifié lance `game/fetch.sh` et ouvre un ticket si une empreinte change ; remplace la surveillance à la main de PC-10 | Claude | — | fait 01/12/2026 : `.github/workflows/watch.yml`, hebdomadaire, ticket « game-changed » ; premier passage à lancer à la main pour l'éprouver |
| PC-15 | P2 | outillage | Intégration continue, reprise des deux dépôts Taxe au Giga (`tests.yml`) : `npm run parity` et les tests du bot à chaque poussée et demande de fusion | Claude | — | fait 01/12/2026 : `.github/workflows/tests.yml` (parité 300 s, actionlint, zizmor) ; tests du bot à y ajouter avec le bot |
| PC-16 | P2 | bot | Forme du script, reprise de Taxe au Giga : poignée `window.__paperclip` (état, `stats()`, journal, fonctions pures exposées aux tests), réglages persistés (`localStorage`) et exportables en profil JSON validé strictement, page d'installation sur GitHub Pages | Claude | — | ouvert |
| PC-17 | P1 | stratégie | Route de départ du pilote : table de route du WR humain (tableur de JJ) et seuils chiffrés (Zurd, Kragnir), chacun mesuré au simulateur ; détail : `dev/etudes/ressources-du-jeu.md` | Claude | — | ouvert |
| PC-18 | P2 | simulateur | Oracle indépendant de formules (teemo.dev) confronté ligne à ligne à `main.js` v3, puis tests de non-régression des changements 2017 → v3 (Momentum, `powMod`, Strategic Attachment, Probe Trust, Threnody) | Claude | — | ouvert |
| PC-19 | P2 | stratégie | Idées du TAS de Hoffmann (chaînes de projets parallèles, échelle processeurs/mémoire, solveur de tournoi, assistants à fréquences distinctes) reprises comme idées seulement : dépôt sans licence, rien n'est copié | Claude | — | ouvert |
| PC-20 | V | veille | Cible chiffrée : agent PCIA 1:10:52 IGT (hasard à graine fixe, code non publié) ; record humain christopho 1:33:42 IGT ; à comparer à nos mesures en ticks | Claude | — | veille |
| PC-21 | P3 | conseil | Graphe de déblocage des projets (sleepymurph, licence CC BY-NC-SA : attribution, pas d'usage commercial) pour le mode Conseil | Claude | — | ouvert |
| PC-22 | P1 | stratégie | Phase 3 : gagner les batailles pour gagner de l'honneur et monter la confiance maximale des sondes (bloquée à 20) ; points de combat, déclenchement, projets d'honneur (Name the Battles, Monument, Glory, Strategic Attachment) | Claude | — | ouvert : mesures en cours (`dev/mesures.md`) |
| PC-23 | P2 | simulateur | La phase 3 est lente au simulateur (animation des batailles toutes les 16 ms, ≈ 10 min de calcul par heure de jeu) : chercher un pas plus grand sans changer l'issue des batailles, contrôlé par parité | Claude | — | ouvert |
| PC-24 | P2 | simulateur | Le saut de l'animation des batailles quand aucune ne tourne (`sim.js`, `sim-jsdom.js`) n'est pas couvert par le contrôle de parité, qui ne joue que le début de partie : parité à contrôler sur une partie entrée dans l'espace | Claude | — | ouvert |
| PC-25 | P2 | bot | Panneau du script utilisateur (mode Conseil et bascules par module), lot d'interface à part : skill `interface-outil` (captures, contrastes, relecture ciblée) | Claude | — | ouvert |
| PC-26 | P2 | stratégie | Anticipation par simulation (`sim/run-mpc.js`) : mesurer le gain sur une partie complète, puis la porter dans le navigateur (simulateur léger dans un worker) pour le mode Conseil | Claude | — | ouvert |
| PC-27 | P2 | bot | Essai du script utilisateur dans un vrai navigateur (Tampermonkey, page officielle), sur une page sans sauvegarde de Romain : le jeu sauvegarde dans le navigateur et l'essai écraserait sa partie | Claude, Romain pour l'installation | — | ouvert |
| PC-28 | P2 | outillage | Passage du projet sous Claude Code, calculs longs déportés : les calculs longs (recherche de réglages, parties multi-graines, anticipation par simulation) y survivent aux réponses, ce que la session claude.ai ne permet pas (2 cœurs, tâches de fond arrêtées après la réponse) ; puis ligne de lancement et cahier de lot | Romain (prérequis), puis Claude | N1 | ouvert : Claude Code reste sur le Mac, calculs ciblés envoyés au NUC par SSH dans des conteneurs Docker éphémères (Romain, 01/12) ; attend les prérequis du cahier |
