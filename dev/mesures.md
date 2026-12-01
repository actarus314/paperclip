# Paperclip — mesures

*Maintainer's working notes, in French: benchmark results of the bots in the simulator.*

Journaux bruts, résultats JSON, recherche de réglages (`tune-p1.jsonl`) et instantanés : `dev/mesures/`. `tune-p1.jsonl` est à écarter : ses mutations partaient du milieu de chaque plage et non des défauts du bot (défaut de `sim/tune.js` corrigé le 01/12/2026), et le bot a changé de structure depuis.

Étalon : temps de jeu (ticks de 10 ms) jusqu'au message de fin du jeu (`milestoneFlag` 15), dans le simulateur, à graine fixe, sans triche sauf mention. Une ligne par mesure, la plus récente en tête de chaque tableau ; le code mesuré est le commit cité.

## Parties complètes

| Date | Bot | Graine | Phase 2 | Espace | Fin | Note |
|---|---|---|---|---|---|---|
| 01/12/2026 | `bot/core.js` (337ee14) | 2 | 1:16:38 | 1:55:07 | **4:11:26** | 30 actions/s |
| 01/12/2026 | `bot/core.js` (relance des sondes) | 1 | — | — | **4:43** | minute de fin relevée par `dev/mesures/stuck2.js`, sans les jalons ; à remesurer avec `run-bot.js` |
| 01/12/2026 | `bot/core.js` (337ee14) | 1 | — | — | bloquée | toutes les sondes mortes au combat et plus aucune relancée (règle des 3 000 lancements) : corrigé, relance quand il n'en reste aucune |
| 01/12/2026 | `bot/core.js` (cf58a5e) | 1 | 1:41:56 | 2:32:30 | **5:05:02** | 30 actions/s ; avant le clic quantique au-delà du plafond et la règle 6 processeurs |
| 01/12/2026 | marclitchfield/paperclips-auto (2019) | 1 | 4:28:40 | 4:55:39 | 6:09:46 | |
| 01/12/2026 | paperclips-pilot 1.0.3 | 1 | — | — | — | arrêté à 1 h de jeu (1.85e8 trombones, phase 1) : sous jsdom, ≈ 1 h de calcul par heure de jeu |

Repères extérieurs : agent PCIA 1:10:52 IGT (graine fixe, code non publié) ; record humain christopho 1:33:42 IGT ; `dev/etudes/ressources-du-jeu.md`.

## Débit du simulateur (heures de jeu simulées par minute de calcul, `bot/core.js`, parties de 2 h lancées ensemble)

| Date | Machine | 1 partie | Toutes les parties ensemble |
|---|---|---|---|
| 01/12/2026 | session claude.ai (2 cœurs) | 2.1 | 4.1 (2 parties) ; mesuré sur des parties de 1 h, 29 s chacune |

## Phase 1 seule (minutes jusqu'à « Release the HypnoDrones »), graines 1 / 2

| Date | Réglage essayé (le reste par défaut du moment) | Minutes |
|---|---|---|
| 01/12/2026 | `minProc` 6, `memEvery` 1 (devenu défaut) | 73.7 / 76.7 |
| 01/12/2026 | `maxClippers` 75 | 173 / 74.7 |
| 01/12/2026 | `investFrom` 0.5 | 78.8 / 91.2 |
| 01/12/2026 | `aps` 0 (actions illimitées) | 85.8 / > 180 |
| 01/12/2026 | défaut (clic quantique au-delà du plafond) | 78.8 / 91.2 |
| 01/12/2026 | `quantumAboveCap` false | 102 / > 180 |

## Phase 3 seule, depuis l'instantané `dev/mesures/snap-space-s1.json` (espace atteint à 115 min)

Instantané pris à 07:26 le 01/12, avec le code alors en cours entre cf58a5e et e22ae8d : le bot actuel ne le reproduit pas à l'identique. `snap-space-s1b.json` a été pris après 337ee14.

| Date | Conception des sondes | Minutes |
|---|---|---|
| 01/12/2026 | + AutoTourney et Strategic Attachment écartés (créativité gardée pour Name the Battles) | 127.5 |
| 01/12/2026 | + créativité réservée aux projets voulus avant de divertir l'essaim | 129.3 (identique : la créativité partait ailleurs) |
| 01/12/2026 | + cadeaux de l'essaim aux processeurs dans l'espace (contrainte liante) : honneur, confiance 30 puis 40 | 129.3 |
| 01/12/2026 | croissance optimale, 8 points de combat | > 180 (réplication 2 : effondrement) |
| 01/12/2026 | croissance optimale, 6 points de combat | lent (1e12 sondes à 85 min, contre 2.5e13 à 45 min avec 4) |
| 01/12/2026 | parts fixes, guerre à 4 points de combat (avant le calcul de croissance) | 155.3 |
| 01/12/2026 | croissance optimale, 0 point de combat | plafonne : ≈ 2e7 sondes, batailles perdues |
