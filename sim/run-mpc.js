// Planning by simulation (model predictive control): the bot plays the game; every `every` game
// seconds the driver saves the game (the game's own save()), plays K variants of the bot's
// parameters from that save for `horizon` game seconds in fresh simulators, and keeps the variant
// that progresses most. The same loop can run in the browser, in a worker, with the lightweight page.
// Usage: node run-mpc.js [seed=1] [maxGameHours=8] [every=600] [horizon=900] [K=4] [startParams.json] [jsonOut]
'use strict';
const fs = require('fs');
const path = require('path');
const { createGame } = require('./sim');

const BOT = fs.readFileSync(path.join(__dirname, '..', 'bot', 'core.js'), 'utf8');
const [seedArg, hoursArg, everyArg, horizonArg, kArg, startArg, jsonOut] = process.argv.slice(2);
const seed = +(seedArg || 1), maxHours = +(hoursArg || 8), every = +(everyArg || 600), horizon = +(horizonArg || 900), K = +(kArg || 4);
let params = startArg ? JSON.parse(fs.readFileSync(startArg, 'utf8')).params || {} : {};

// Progress of a game, comparable within a phase: reaching a phase dominates, then trust (phase 1),
// clips (phase 2), matter found (phase 3).
function progress(w) {
  if (w.milestoneFlag >= 15) return 4e6 - w.ticks;
  if (w.spaceFlag === 1) return 3e6 + Math.log10(1 + w.foundMatter) * 1000 + Math.log10(1 + w.clips) * 100;
  if (w.humanFlag === 0) return 2e6 + Math.log10(1 + w.clips) * 1000 + (w.availableMatter <= 0 ? 5000 : 0) + w.memory * 10;
  return 1e6 + Math.min(100, w.trust) * 1000 + Math.log10(1 + w.clips) * 100 + Math.log10(1 + w.funds + w.bankroll) * 20 + Math.log10(1 + w.yomi) * 20;
}

const KEYS = ['minMargin', 'memEvery', 'minProc', 'yomiBuffer', 'investFrom', 'investUpgradeShare', 'megaVsClipper', 'wireStockSeconds', 'droneRatio', 'slider', 'powerMargin'];
const BASE = { minMargin: 0.05, memEvery: 4, minProc: 8, yomiBuffer: 2000, investFrom: 0.52, investUpgradeShare: 0.5, megaVsClipper: 1, wireStockSeconds: 2, droneRatio: 1.3, slider: 0, powerMargin: 0.1 };
function variant(p) {
  const q = Object.assign({}, p);
  const k = KEYS[Math.floor(Math.random() * KEYS.length)];
  const cur = q[k] !== undefined ? q[k] : BASE[k];
  const f = Math.exp((Math.random() * 2 - 1) * 0.7);
  q[k] = k === 'minProc' ? Math.max(1, Math.round(cur * f + (Math.random() < 0.5 ? -1 : 1))) : k === 'slider' ? Math.min(200, Math.max(0, Math.round(cur + (Math.random() * 2 - 1) * 50))) : +(cur * f).toFixed(4);
  return q;
}

function playFrom(save, p, seconds, rseed) {
  const g = createGame({ seed: rseed, save });
  g.w.__paperclipParams = p;
  g.eval(BOT);
  g.advance(seconds * 1000);
  return progress(g.w);
}

const live = createGame({ seed });
live.w.__paperclipParams = params;
live.eval(BOT);
const w = live.w;
const stages = {}; const decisions = [];
const t0 = Date.now();
for (let t = 0; t < maxHours * 3600; t += every) {
  // decide: variants of the current parameters, played from the current state
  live.eval('save()');
  const save = live.storage();
  const cands = [params, ...Array.from({ length: K - 1 }, () => variant(params))];
  const scores = cands.map((c, i) => playFrom(save, c, horizon, 1000 + t + i));
  const bi = scores.indexOf(Math.max(...scores));
  if (bi > 0) {
    params = cands[bi];
    Object.assign(w.__paperclip.params, params);
  }
  decisions.push({ t, phase: w.spaceFlag ? 3 : w.humanFlag ? 1 : 2, chose: bi, gain: +(scores[bi] - scores[0]).toFixed(1) });
  live.advance(every * 1000);
  for (const [n, c] of [['phase2', w.humanFlag === 0], ['space', w.spaceFlag === 1], ['end', w.milestoneFlag >= 15]]) if (c && !(n in stages)) stages[n] = w.ticks;
  process.stderr.write(`[${(w.ticks / 360000).toFixed(2)} h] trust=${w.trust} clips=${w.clips.toExponential(2)} human=${w.humanFlag} space=${w.spaceFlag} chose=${bi} real=${((Date.now() - t0) / 1000).toFixed(0)} s\n`);
  if (w.milestoneFlag >= 15) break;
}
const result = { seed, every, horizon, K, stages, finished: w.milestoneFlag >= 15, ticks: w.ticks, params, decisions, realSeconds: Math.round((Date.now() - t0) / 1000) };
console.log(JSON.stringify(result));
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(result, null, 1) + '\n');
