# Working on paperclip with Claude

Advisor and auto-clicker bot for Universal Paperclips, with an offline simulator used as its benchmark. Everything in this repository is in English except `dev/`.

- **State, decisions and open items** are the maintainer's working notes in `dev/`, in French (an exception to the English rule, limited to `dev/`: the `passation` tooling reads French column names and statuses): `dev/contexte.md` (knowledge, decisions, state, pitfalls) and `dev/AVANCEMENT.md` (everything left to do, one line per item). Read both before any work; update them at each delivery.
- **Skills**: `passation` (resuming and closing work), `document-versionne`, `interface-outil` for the bot's panel.
- **Resuming**: `game/fetch.sh` (exit code 2 = the game changed online: check everything again), then `cd sim && npm ci && npm run parity`.
- **Project rules**: the game is never committed (Frank Lantz's rights); every measure of the bot is taken in the simulator with a fixed seed, in game ticks until the end, with and without cheats separately; the bot clicks the game's buttons and never writes its variables, except through the game's own cheat functions, each use shown in its panel. Commit messages, code, comments and file names in English. Nothing private goes into this public repository (no account names other than the repository owner, no machine names, addresses, keys or private bot code); everything the project needs lives in the repository itself, so a session never depends on memory outside it.
