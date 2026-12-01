// Traces a bot's game minute by minute: the main economy variables, to see where it stalls.
// Usage: node trace.js <bot.js> [seed=1] [gameMinutes=30] [everySeconds=60] ['{"param":value}']
'use strict';
const fs = require('fs');
const { createGame } = require('./sim');
const [botFile, seedArg, minArg, everyArg, paramsArg] = process.argv.slice(2);
const game = createGame({ seed: +(seedArg || 1) });
const w = game.w;
if (paramsArg) w.__paperclipParams = JSON.parse(paramsArg);
game.eval(fs.readFileSync(botFile, 'utf8'));
const every = +(everyArg || 60), total = +(minArg || 30) * 60;
const f = (x, d = 0) => (Math.abs(x) >= 1e6 ? x.toExponential(2) : x.toFixed(d));
console.log('t(s)   clips      funds     unsold  wire    mgn  dem   clip mega mkt  trust P/M  ops     creat yomi  acts');
for (let s = every; s <= total; s += every) {
  game.advance(every * 1000);
  const st = w.__paperclip ? w.__paperclip.stats() : { actions: 0 };
  if (w.humanFlag === 0 && w.spaceFlag === 0 && s % (every * 3) !== 0) continue;
  if (w.humanFlag === 0 && w.spaceFlag === 0) {
    console.log(`${String(s).padStart(5)} EARTH clips=${f(w.clips)} unused=${f(w.unusedClips)} matter=${f(w.availableMatter)} acq=${f(w.acquiredMatter)} wire=${f(w.wire)} harv=${w.harvesterLevel} wd=${w.wireDroneLevel} fact=${w.factoryLevel} farm=${w.farmLevel} batt=${w.batteryLevel} pow=${w.powMod.toFixed(2)} stored=${f(w.storedPower)} gifts=${w.swarmGifts} P/M=${w.processors}/${w.memory} ops=${f(w.operations)} yomi=${f(w.yomi)} creat=${f(w.creativity)} acts=${st.actions}`);
    continue;
  }
  if (w.spaceFlag === 1) {
    console.log(`${String(s).padStart(5)} SPACE clips=${f(w.clips)} unused=${f(w.unusedClips)} found=${f(w.foundMatter)} avail=${f(w.availableMatter)} probes=${f(w.probeCount)} drifters=${f(w.drifterCount)} trust=${w.probeTrust}/${w.maxTrust} design=${[w.probeSpeed, w.probeNav, w.probeRep, w.probeHaz, w.probeFac, w.probeHarv, w.probeWire, w.probeCombat].join(',')} honor=${f(w.honor)} yomi=${f(w.yomi)} acts=${st.actions}`);
    continue;
  }
  console.log([String(s).padStart(5), f(w.clips).padStart(10), f(w.funds, 2).padStart(10), f(w.unsoldClips).padStart(7), f(w.wire).padStart(7),
    w.margin.toFixed(2), f(w.demand, 1).padStart(5), String(w.clipmakerLevel).padStart(4), String(w.megaClipperLevel).padStart(4),
    String(w.marketingLvl).padStart(3), String(w.trust).padStart(5), `${w.processors}/${w.memory}`.padStart(5), f(w.operations).padStart(7),
    f(w.creativity).padStart(5), f(w.yomi).padStart(5), String(st.actions).padStart(6)].join(' '));
}
if (w.__paperclip) { const st = w.__paperclip.stats(); console.log(JSON.stringify(st.byKind)); console.log(st.log.slice(-15).join('\n')); }
console.log('errors', [...new Set(game.errors)].slice(0, 5));
