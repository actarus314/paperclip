// Times phase 1 (until "Release the HypnoDrones") for a set of parameters, on several seeds.
// Usage: node p1time.js '{"param":value}' [seeds=1,2] [maxHours=3]
'use strict';
const fs = require('fs');
const path = require('path');
const { createGame } = require('./sim');
const params = JSON.parse(process.argv[2] || '{}');
const seeds = (process.argv[3] || '1,2').split(',').map(Number);
const max = +(process.argv[4] || 3) * 360000;
const bot = fs.readFileSync(path.join(__dirname, '..', 'bot', 'core.js'), 'utf8');
const out = seeds.map(seed => {
  const g = createGame({ seed }); g.w.__paperclipParams = params; g.eval(bot);
  while (g.w.humanFlag === 1 && g.w.ticks < max) g.advance(10000);
  return g.w.humanFlag === 0 ? +(g.w.ticks / 6000).toFixed(1) : `>${max / 6000} (trust ${g.w.trust})`;
});
console.log(JSON.stringify(params), 'phase 1 minutes:', out.join(' / '));
