// Plays phase 3 from a space snapshot and reports its duration; with --trace, prints the probes every 5 game minutes.
// Usage: node p3run.js <snapshot.json> '{"param":value}' [maxHours=4] [--trace]
'use strict';
const fs = require('fs');
const path = require('path');
const { createGame } = require('./sim');
const [snapFile, paramsArg, hoursArg] = process.argv.slice(2);
const trace = process.argv.includes('--trace');
const snap = JSON.parse(fs.readFileSync(snapFile, 'utf8'));
const g = createGame({ seed: 11, save: snap.storage });
const w = g.w;
w.__paperclipParams = JSON.parse(paramsArg || '{}');
g.eval(fs.readFileSync(path.join(__dirname, '..', 'bot', 'core.js'), 'utf8'));
const start = w.ticks, max = +(hoursArg || 4) * 360000;
const f = x => (x >= 1e4 ? x.toExponential(2) : String(Math.round(x)));
let next = 0;
while (w.milestoneFlag < 15 && w.ticks - start < max) {
  g.advance(10000);
  if (trace && w.ticks - start >= next) {
    next += 30000;
    console.log(`${((w.ticks - start) / 6000).toFixed(0)}min probes=${f(w.probeCount)} drift=${f(w.drifterCount)} found=${f(w.foundMatter)} avail=${f(w.availableMatter)} clips=${f(w.clips)} unused=${f(w.unusedClips)} trust=${w.probeTrust}/${w.maxTrust} d=${[w.probeSpeed, w.probeNav, w.probeRep, w.probeHaz, w.probeFac, w.probeHarv, w.probeWire, w.probeCombat].join(',')} honor=${f(w.honor)} yomi=${f(w.yomi)} P/M=${w.processors}/${w.memory} gifts=${w.swarmGifts} creat=${f(w.creativity)} ops=${f(w.operations)}`);
  }
}
console.log(JSON.stringify(JSON.parse(paramsArg || '{}')), 'phase 3 minutes:', w.milestoneFlag >= 15 ? ((w.ticks - start) / 6000).toFixed(1) : `>${max / 6000}`, 'errors', g.errors.length);
