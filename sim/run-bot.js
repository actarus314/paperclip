// Runs a bot script inside the simulator until the end of the game (or a time limit)
// and reports the game ticks at each stage: the benchmark of the project.
// Usage: node run-bot.js <bot.js> [seed=1] [maxGameHours=12] [jsonOut]
// A tick is 10 ms of game time (main loop); the game's own end message fires at milestoneFlag 15.
'use strict';
const fs = require('fs');
const { createGame } = require('./sim');

const [botFile, seedArg, hoursArg, jsonOut] = process.argv.slice(2);
if (!botFile) { console.error('usage: node run-bot.js <bot.js> [seed] [maxGameHours] [jsonOut]'); process.exit(2); }
const seed = +(seedArg || 1), maxHours = +(hoursArg || 12);

const game = createGame({ seed });
const w = game.w;
game.eval(fs.readFileSync(botFile, 'utf8'));

const stages = {};
const mark = (name, cond) => { if (!(name in stages) && cond) stages[name] = w.ticks; };
const t0 = Date.now();
let lastLog = 0;
for (let s = 0; s < maxHours * 3600; s++) {
  game.advance(1000);
  mark('phase2 (humanFlag 0)', w.humanFlag === 0);
  mark('space (spaceFlag 1)', w.spaceFlag === 1);
  mark('end (milestoneFlag 15)', w.milestoneFlag >= 15);
  if (w.milestoneFlag >= 15) break;
  if (s - lastLog >= 1800) {
    lastLog = s;
    process.stderr.write(`[${(s / 3600).toFixed(1)} h] clips=${w.clips.toExponential(3)} milestone=${w.milestoneFlag} human=${w.humanFlag} space=${w.spaceFlag} real=${((Date.now() - t0) / 1000).toFixed(0)} s\n`);
  }
}
const hms = t => { const s = Math.round(t / 100); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const result = {
  bot: botFile, seed, finished: w.milestoneFlag >= 15,
  stages: Object.fromEntries(Object.entries(stages).map(([k, v]) => [k, { ticks: v, gameTime: hms(v) }])),
  lastTicks: w.ticks, lastGameTime: hms(w.ticks), milestoneFlag: w.milestoneFlag, clips: w.clips,
  realSeconds: Math.round((Date.now() - t0) / 1000),
  errors: [...new Set(game.errors)].slice(0, 10),
};
console.log(JSON.stringify(result, null, 1));
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(result, null, 1) + '\n');
