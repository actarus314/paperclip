# paperclip

An advisor and auto-clicker bot for [Universal Paperclips](https://www.decisionproblem.com/paperclips/index2.html), with an offline simulator used as its benchmark.

- `sim/`: the game runs outside the browser (Node), with a fixed random seed, much faster than real time; `npm run parity` checks it against a full jsdom page.
- `game/fetch.sh`: downloads the game and checks that it has not changed since the studied version.
- `dev/`: the maintainer's working notes (context, open items), in French.

Universal Paperclips belongs to Frank Lantz; it is neither copied into this repository nor covered by its license. The code of this repository is under the MIT license (`LICENSE`).
