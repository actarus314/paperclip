// Runs the paperclips-pilot Firefox extension (unpacked, MIT, by Christophe Devienne) inside the
// jsdom simulator until the end of the game, to measure it against the same benchmark as run-bot.js.
// The extension observes the page (MutationObserver) and renders its own panel with Elm: it needs
// jsdom and the async stepping of sim-jsdom.js, so it runs about 30 times slower than run-bot.js.
// Usage: node run-pilot.js <unpacked extension dir> [seed=1] [maxGameHours=12] [jsonOut]
'use strict';
const fs = require('fs');
const path = require('path');
const { createGame } = require('./sim-jsdom');
const { GAME_DIR } = require('./sim');

(async () => {
  const [extDir, seedArg, hoursArg, jsonOut] = process.argv.slice(2);
  if (!extDir) { console.error('usage: node run-pilot.js <extension dir> [seed] [maxGameHours] [jsonOut]'); process.exit(2); }
  const seed = +(seedArg || 1), maxHours = +(hoursArg || 12);
  const game = createGame({ dir: GAME_DIR, seed });
  const w = game.w;
  // checkVisibility() (no options: only display:none hides), missing from jsdom
  w.Element.prototype.checkVisibility = function () {
    for (let n = this; n && n.nodeType === 1; n = n.parentElement) if (w.getComputedStyle(n).display === 'none') return false;
    return this.isConnected;
  };
  w.chrome = { runtime: { getURL: p => 'about:blank#' + p } }; // its save/load bridge is not needed here
  for (const f of ['app.js', 'main.js']) w.eval(fs.readFileSync(path.join(extDir, f), 'utf8') + `\n//# sourceURL=${f}`);
  await game.advanceAsync(500);

  const start = [...w.document.querySelectorAll('#pilotDiv button')].find(b => /^\s*Start( autopilot)?\s*$/.test(b.textContent));
  if (!start) { console.error('Start button of the pilot panel not found'); process.exit(1); }
  start.click();

  const stages = {};
  const mark = (name, cond) => { if (!(name in stages) && cond) stages[name] = w.ticks; };
  const t0 = Date.now();
  let lastLog = 0;
  for (let s = 0; s < maxHours * 3600; s++) {
    await game.advanceAsync(1000);
    mark('phase2 (humanFlag 0)', w.humanFlag === 0);
    mark('space (spaceFlag 1)', w.spaceFlag === 1);
    mark('end (milestoneFlag 15)', w.milestoneFlag >= 15);
    if (w.milestoneFlag >= 15) break;
    if (s - lastLog >= 600) {
      lastLog = s;
      process.stderr.write(`[${(s / 3600).toFixed(2)} h] clips=${w.clips.toExponential(3)} milestone=${w.milestoneFlag} human=${w.humanFlag} space=${w.spaceFlag} real=${((Date.now() - t0) / 1000).toFixed(0)} s\n`);
    }
  }
  const hms = t => { const s = Math.round(t / 100); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  const result = {
    bot: 'paperclips-pilot', seed, finished: w.milestoneFlag >= 15,
    stages: Object.fromEntries(Object.entries(stages).map(([k, v]) => [k, { ticks: v, gameTime: hms(v) }])),
    lastTicks: w.ticks, lastGameTime: hms(w.ticks), milestoneFlag: w.milestoneFlag, clips: w.clips,
    realSeconds: Math.round((Date.now() - t0) / 1000),
    errors: [...new Set(game.errors)].slice(0, 10),
  };
  console.log(JSON.stringify(result, null, 1));
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(result, null, 1) + '\n');
})();
