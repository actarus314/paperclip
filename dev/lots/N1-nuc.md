# Lot N1 — mise en route sur le NUC

*Maintainer's working notes, in French: work order of lot N1 (moving the project to Claude Code on the maintainer's server).*

Registre : PC-28. Décision de Romain (01/12/2026) : Claude Code tourne sur le NUC, pas sur le portable (bruyant et en veille capot fermé sous charge longue). Les calculs longs (recherche de réglages, parties multi-graines, anticipation par simulation) s'y lancent dans des sessions `tmux` qui survivent aux conversations.

## Comment le projet atteint le NUC

Un fil du projet claude.ai peut tourner sur une machine de Romain par Remote Control ([doc](https://code.claude.com/docs/en/claude-projects#run-a-thread-on-your-own-computer), lue le 01/12/2026) : `claude remote-control` lancé dans le dossier du dépôt (Claude Code ≥ 2.1.302), puis « Work locally » dans le projet. Un tel fil part avec les instructions du projet, **sans ses fichiers de mémoire** : le dépôt doit se suffire, ce qui est le cas depuis db2153c. Le fil s'arrête si `claude remote-control` s'arrête : il tourne lui-même dans `tmux`. Mode `same-dir` (défaut) plutôt que `--spawn worktree` : un worktree n'a ni `sim/node_modules` ni le jeu (ignorés par git), et ses fichiers non commités se perdent à la fin du fil, ce qui ne convient pas à des calculs de plusieurs heures. Un seul fil à la fois dans ce dossier.

## Prérequis (Romain, une fois, sur le NUC)

1. Node 26 (CI sur 26) : le paquet d'Ubuntu 24.04 (`apt install nodejs`) est en 18.19, trop ancien. Dépôt apt de NodeSource, qui publie Node 26 pour noble : `curl -fsSL https://deb.nodesource.com/setup_26.x | sudo -E bash - && sudo apt install -y nodejs`, contrôle `node -v`.
2. git, tmux (`sudo apt install -y git tmux`) et gitleaks, absent des paquets d'Ubuntu : binaire des publications GitHub de gitleaks dans `/usr/local/bin`, contrôle `gitleaks version`. Sans lui, le hook du dépôt refuse tout commit.
3. Claude Code ≥ 2.1.302, connecté au compte (`claude`, puis connexion), contrôle `claude --version`.
4. Dépôt cloné (`git clone https://github.com/actarus314/paperclip ~/paperclip`). Poussée : jeton à grain fin limité à `actarus314/paperclip` (droit Contents en écriture, date d'expiration), confié à git par `gh auth login --with-token` puis `gh auth setup-git`, ou par un assistant d'identifiants de git ; le jeton ne va jamais dans le dépôt.
5. `tmux new -d -s paperclip-rc 'cd ~/paperclip && claude remote-control'`, puis `tmux attach -t paperclip-rc` une fois pour répondre `y` à « Enable Remote Control? » (détacher : Ctrl-b d). Dans le projet claude.ai : « Work locally », dossier `~/paperclip`.

## Travail (Claude, dans le fil local)

1. Reprise selon passation : `CLAUDE.md`, contexte, registre ; outils à jour (`D=$(mktemp -d) && bash <skills>/outils-versionnement/assets/passation.sh --references "$D" --skills <skills> && bash "$D/passation.sh" --maj-outils "$D" --depot ~/paperclip`) ; hooks armés (`core.hooksPath`, réglage local : un clone arrive désarmé). Vérifier que les skills `passation`, `document-versionne` et `interface-outil` sont lisibles dans ce fil ; sinon le dire à Romain avant d'aller plus loin.
2. `game/fetch.sh`, puis `cd sim && npm ci && npm run parity` : parité identique exigée.
3. Banc de débit, consigné dans la section « Débit » de `dev/mesures.md` : depuis `sim/`, `for N in 1 8 24 32; do s=$(date +%s); seq 1 $N | xargs -P $N -I{} node run-bot.js ../bot/core.js {} 2 >/dev/null 2>&1; e=$(( $(date +%s)-s )); echo "N=$N ${e}s $(( N*120/e )) h/min"; done` (débit = N × 2 h × 60 / secondes). Le i9 est hybride (8 cœurs P, 16 cœurs E, 32 fils) : le palier où le débit cesse de croître fixe le nombre de parties à lancer ensemble.
4. Premier calcul long, dans `tmux` : `tmux new -d -s tune 'cd ~/paperclip/sim && node tune.js --goal phase2 --seeds 1,2,3,4 --workers <palier du banc moins 8 fils laissés aux services du NUC et à la session> --iters 60 --out ../dev/mesures/tune-p1-nuc.jsonl 2>&1 | tee ../dev/mesures/tune-p1-nuc.log'`. Départ des défauts de `bot/core.js` (`tune-p1.jsonl` est antérieur aux changements de structure du bot : non comparable). Le meilleur réglage est ensuite confirmé sur d'autres graines (5 à 8) avant d'entrer dans les défauts (règle du projet : un réglage ne vaut que mesuré à graine fixe, sur plusieurs graines pour ne pas prendre la chance pour un progrès). `sim/best-*.json` est ignoré par git : le `.jsonl` garde tout.
5. Commiter et pousser sur `main` les mesures et les notes au fil du lot (fichiers nommés), pas seulement à la fin : un calcul de plusieurs heures peut survivre au fil.
6. Clôture selon passation (`passation.sh --strict --suivant <lot>`) : PC-28 close, mesures consignées, lot suivant proposé (phase 1, PC-6, ou phase 3, PC-22 et PC-23).

## Critères de fin

- Parité identique sur le NUC ; banc consigné ; recherche de réglages lancée et son premier résultat consigné, ou son échec expliqué.
- Aucune connaissance hors du dépôt n'a servi (les identifiants de Romain sur le NUC mis à part) : tout fait appris en route est versé dans `dev/`.
