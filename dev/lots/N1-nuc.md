# Lot N1 — calculs longs déportés sur le NUC

*Maintainer's working notes, in French: work order of lot N1 (long computations sent to the maintainer's server, Claude Code staying on the laptop).*

Registre : PC-28. Décision de Romain (01/12/2026, remplace celle du matin) : Claude Code reste sur le Mac ; le NUC ne reçoit que des calculs précis et ciblés, par SSH, sans rien installer côté Claude sur le NUC. Raison : 24 cœurs contre 10, et le portable sous charge longue est bruyant et se met en veille ; garder Claude Code sur le poste habituel.

## Principe

- **Sur le Mac** : le dépôt, Claude Code, git et la poussée vers GitHub. Les sessions viennent du projet claude.ai (« Work locally », [doc](https://code.claude.com/docs/en/claude-projects#run-a-thread-on-your-own-computer), lue le 01/12/2026). Un fil local part avec les instructions du projet mais **sans ses fichiers de mémoire** : le dépôt se suffit (depuis db2153c).
- **Sur le NUC** : un dossier de calcul et des conteneurs Docker éphémères (image officielle `node:26-slim`), lancés détachés (`docker run -d`) : ils survivent à la coupure SSH et à la veille du Mac. Le NUC ne reçoit que `sim/`, `bot/` et `game/` (le jeu téléchargé sur le Mac), jamais `.git` ni identifiant GitHub ; il ne renvoie que des fichiers de résultats.
- **Retour** : les résultats reviennent sur le Mac par `rsync`, sont consignés dans `dev/mesures/` et commités depuis le Mac.
- Le nom de l'hôte SSH et le dossier de calcul n'entrent pas dans le dépôt public : deux variables d'environnement de la session, `PAPERCLIP_CALC_HOST` (alias de `~/.ssh/config`) et `PAPERCLIP_CALC_DIR` (chemin absolu sur le NUC, hors de tout dépôt).
- Durcissement des conteneurs (le groupe `docker` vaut root sur le NUC ; mêmes règles que la skill `docker-compose-security`) : `--network none --cap-drop ALL --security-opt no-new-privileges --pids-limit 4096 --memory <plafond>`, utilisateur non root.

## Prérequis (Romain, une fois)

1. **Mac** : dépôt cloné dans un dossier de ton choix ; Node 26 (déjà présent : v26.13.1) ; gitleaks (`brew install gitleaks` : sans lui, le hook du dépôt refuse tout commit) ; poussée par un jeton à grain fin limité à `actarus314/paperclip` (droit Contents en écriture, date d'expiration), hors du dépôt.
2. **Claude Desktop** : Réglages › Code, activer « Let your phone and claude.ai start sessions here » et ajouter le dossier du dépôt (Claude Code ≥ 2.1.302). Le Mac doit rester allumé, application ouverte, pendant que le fil travaille ; les calculs du NUC, eux, continuent sans lui.
3. **NUC** : rien à installer. Vérifier seulement, depuis le Mac, `ssh <alias> 'docker version && rsync --version'` sans `sudo` (utilisateur dans le groupe `docker` ; rsync doit exister aux deux bouts).
4. Dans le projet : « Work locally », dossier du dépôt, avec `PAPERCLIP_CALC_HOST=<alias>` et `PAPERCLIP_CALC_DIR=<chemin absolu>` donnés dans le message de lancement (jamais commités).

## Travail (Claude, dans le fil local du Mac)

1. Reprise selon passation : `CLAUDE.md`, contexte, registre ; outils à jour (`passation.sh --references` puis `--maj-outils`) ; hooks armés (`core.hooksPath`, réglage local). Vérifier que les skills `passation`, `document-versionne` et `interface-outil` sont lisibles dans ce fil ; sinon le dire à Romain avant d'aller plus loin.
2. `game/fetch.sh`, puis `cd sim && npm ci && npm run parity` sur le Mac (calcul court) : parité identique exigée. Sur macOS, `sha256sum` peut manquer : si `fetch.sh` sort en 2 alors que rien n'a changé en ligne, comparer avec `shasum -a 256 -c checksums.sha256` et rendre `fetch.sh` portable.
3. Écrire `tools/remote.sh` (en anglais, dépôt public). Hôte et dossier lus dans `PAPERCLIP_CALC_HOST` et `PAPERCLIP_CALC_DIR`, refus clair si l'un manque.
   - `push` : rsync de `sim/`, `bot/`, `game/` vers `$PAPERCLIP_CALC_DIR`, sans `node_modules` ni `out/` ; options simples (`-a --delete --exclude`), le rsync de macOS pouvant être `openrsync` ; jamais `--delete` sur `out/`.
   - `run <nom> <cpus> -- <commande>` : la commande est écrite dans `out/<nom>/cmd.sh` (pas de guillemets imbriqués entre ssh et `sh -c`), puis lancée par un script exécuté **côté NUC** (l'utilisateur `$(id -u):$(id -g)` et les chemins s'y évaluent, pas sur le Mac) : `mkdir -p out/<nom>` puis `docker run -d --init --name paperclip-<nom> --cpus <cpus> --user <uid:gid du NUC> <durcissement> -v "$PAPERCLIP_CALC_DIR":/w -w /w/sim node:26-slim sh -c 'exec sh /w/out/<nom>/cmd.sh > /w/out/<nom>/log 2>&1'`. Sans `--rm` : `docker logs` et le code de sortie restent jusqu'à `clean` ; `--init` et `exec` pour qu'un `docker stop` atteigne les parties lancées par `fork`.
   - `status` (conteneurs `paperclip-*`, état, code de sortie, fin de `log`), `pull <nom>` (rsync de `out/<nom>/` vers `dev/mesures/<nom>/`), `stop <nom>`, `clean <nom>` (conteneur et `out/<nom>/`, après `pull`).
   - Essai : une partie de 0.1 h ; puis **contrôle Mac / NUC** : la même partie (graine 1, 1 h de jeu, `run-bot.js` avec sortie JSON) sur les deux, résultat identique exigé (arm64 contre x86 ; un écart arrête le lot). Le simulateur n'a besoin d'aucune dépendance npm (`sim/sim.js` n'emploie que Node) ; jsdom ne sert qu'à la parité, faite sur le Mac.
4. Banc de débit sur le NUC, consigné dans la section « Débit » de `dev/mesures.md` : N = 1, 8, 24, 32 parties `node run-bot.js ../bot/core.js <graine> 2` en parallèle dans un conteneur à `--cpus N`, chronométrées (débit = N × 2 h × 60 / secondes). Le i9 est hybride (8 cœurs P, 16 cœurs E, 32 fils) : le palier où le débit cesse de croître fixe le nombre de parties à lancer ensemble ; en laisser 8 fils aux services du NUC.
5. Premier calcul long, en dérogation déclarée à l'étalon « jusqu'à la fin » (cible intermédiaire : sortie de phase 1, sans triche, le module de triche étant éteint par défaut) : `node tune.js --goal phase2 --seeds 1,2,3,4 --workers <W> --iters 60 --rng 1 --out ../out/tune-p1-nuc/tune.jsonl`, avec `W` multiple de 4 (une itération essaie `W / 4` candidats sur les 4 graines) et `--cpus W` ; lancé par `run`, suivi par `status`, rapatrié par `pull`. Les mutations partent des défauts de `bot/core.js` et la recherche se rejoue à l'identique avec le même `--rng` (corrigé le 01/12 : avant, les mutations partaient du milieu de chaque plage, ce qui a faussé `dev/mesures/tune-p1.jsonl`). Confirmation du meilleur réglage sur les graines 5 à 8, contre les défauts : `node tune.js --goal phase2 --iters 0 --seeds 5,6,7,8 --start '<meilleur>' --out …` puis la même commande sans `--start`. Il n'entre dans les défauts du bot que s'il l'emporte aussi là (règle du projet : un réglage ne vaut que mesuré à graine fixe, sur plusieurs graines pour ne pas prendre la chance pour un progrès), puis la partie complète des graines 1 et 2 est remesurée (`run-bot.js`) et consignée.
6. Commiter et pousser depuis le Mac au fil du lot (fichiers nommés) ; un calcul encore en cours sur le NUC à la clôture se rapatrie dans le lot suivant, que le registre nomme.
7. Clôture selon passation (`passation.sh --strict --suivant <lot>`) : PC-28 close, mesures consignées, lot suivant proposé (phase 1, PC-6, ou phase 3, PC-22 et PC-23).

## Critères de fin

- Parité identique sur le Mac ; `tools/remote.sh` essayé ; banc du NUC consigné ; recherche de réglages lancée et son premier résultat consigné, ou son échec expliqué.
- Le NUC n'a reçu que du code de calcul et n'a gardé que des résultats ; aucun identifiant ni nom d'hôte dans le dépôt.
- Aucune connaissance hors du dépôt n'a servi (les identifiants de Romain mis à part) : tout fait appris en route est versé dans `dev/`.
