// Plays a bot until a stage and writes the game's save (localStorage) to a file, so that experiments
// on a later phase start from there. Usage: node snapshot.js <phase2|space> <out.json> [seed=1] ['{"param":v}']
'use strict';
const fs = require('fs');
const path = require('path');
const { createGame } = require('./sim');
const [stage, out, seedArg, paramsArg] = process.argv.slice(2);
const g = createGame({ seed: +(seedArg || 1) });
g.w.__paperclipParams = JSON.parse(paramsArg || '{}');
g.eval(fs.readFileSync(path.join(__dirname, '..', 'bot', 'core.js'), 'utf8'));
const reached = () => (stage === 'space' ? g.w.spaceFlag === 1 : g.w.humanFlag === 0);
while (!reached() && g.w.ticks < 8 * 360000) g.advance(10000);
g.w.__paperclip.stop();
g.eval('save()');
fs.writeFileSync(out, JSON.stringify({ stage, ticks: g.w.ticks, storage: g.storage() }));
console.log(`${stage} at ${(g.w.ticks / 6000).toFixed(1)} min -> ${out}`);
