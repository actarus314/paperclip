// Parameter search for the bot: an evolution strategy over bot/core.js PARAMS, each candidate
// played in the simulator (fixed seeds), scored by game ticks until a goal. Runs games in parallel.
// Usage: node tune.js [--goal phase2|space|end] [--hours 3] [--seeds 1,2] [--iters 60] [--workers 2]
//                     [--start '{"param":value}'] [--out tune.jsonl]
// Score: ticks to reach the goal; a game that misses it scores the limit plus a penalty for the
// distance left (trust missing for phase 2), so that the search still has a slope to follow.
'use strict';
const fs = require('fs');
const path = require('path');
const { fork } = require('child_process');

const SPACE = { // name: [min, max, kind]
  minMargin: [0.01, 0.30, 'f'], megaVsClipper: [0.2, 5, 'log'], memEvery: [1, 8, 'f'], minProc: [1, 25, 'i'],
  yomiBuffer: [0, 50000, 'i'], investFrom: [0.5, 0.7, 'f'], investUpgradeShare: [0, 1, 'f'], investKeep: [0, 10, 'f'],
  wireLowSeconds: [1, 20, 'f'], wireHighSeconds: [10, 300, 'f'], wireCheap: [0, 6, 'f'], stockDrainSeconds: [2, 120, 'log'],
  manualUntil: [0, 60, 'i'], maxPhotonicChips: [0, 10, 'i'], wireReserve: [0, 5, 'f'], opsFull: [0.8, 1, 'f'],
};
const RISKS = ['low', 'med', 'hi'];

function arg(name, def) { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : def; }

if (process.argv[2] === '--child') {
  // child: play one game and report the score
  process.on('message', ({ params, seed, goal, hours }) => {
    const { createGame } = require('./sim');
    const game = createGame({ seed });
    const w = game.w;
    w.__paperclipParams = params;
    game.eval(fs.readFileSync(path.join(__dirname, '..', 'bot', 'core.js'), 'utf8'));
    const limit = hours * 360000;
    const reached = () => (goal === 'phase2' ? w.humanFlag === 0 : goal === 'space' ? w.spaceFlag === 1 : w.milestoneFlag >= 15);
    while (w.ticks < limit && !reached()) game.advance(5000);
    let score = w.ticks;
    if (!reached()) score = limit + (goal === 'phase2' ? (100 - Math.min(100, w.trust)) * 36000 : 360000);
    process.send({ score, ticks: w.ticks, reached: reached(), trust: w.trust, errors: game.errors.length });
  });
  return;
}

const goal = arg('goal', 'phase2'), hours = +arg('hours', 3), iters = +arg('iters', 60), workers = +arg('workers', 2);
const seeds = arg('seeds', '1').split(',').map(Number);
const out = arg('out', path.join(__dirname, 'tune.jsonl'));
let best = Object.assign({}, JSON.parse(arg('start', '{}')));

function mutate(p, sigma) {
  const q = Object.assign({}, p);
  const keys = Object.keys(SPACE);
  const n = 1 + Math.floor(Math.random() * 3);
  for (let k = 0; k < n; k++) {
    const name = keys[Math.floor(Math.random() * keys.length)];
    const [lo, hi, kind] = SPACE[name];
    const cur = q[name] !== undefined ? q[name] : (lo + hi) / 2;
    let v;
    if (kind === 'log') v = Math.exp(Math.log(Math.max(cur, 1e-6)) + sigma * 2 * (Math.random() * 2 - 1));
    else v = cur + sigma * (hi - lo) * (Math.random() * 2 - 1);
    v = Math.min(hi, Math.max(lo, v));
    q[name] = kind === 'i' ? Math.round(v) : +v.toFixed(3);
  }
  if (Math.random() < 0.1) q.investRisk = RISKS[Math.floor(Math.random() * 3)];
  return q;
}

const pool = [];
function runOne(params, seed) {
  return new Promise(resolve => {
    const child = fork(__filename, ['--child']);
    child.on('message', m => { child.kill(); resolve(m); });
    child.send({ params, seed, goal, hours });
  });
}
async function evaluate(params) {
  const res = await Promise.all(seeds.map(s => runOne(params, s)));
  return { score: res.reduce((a, r) => a + r.score, 0) / res.length, res };
}
async function main() {
  const t0 = Date.now();
  let bestEval = await evaluate(best);
  fs.appendFileSync(out, JSON.stringify({ iter: 0, kind: 'start', params: best, ...bestEval }) + '\n');
  console.log(`start score ${(bestEval.score / 360000).toFixed(3)} h`, JSON.stringify(bestEval.res.map(r => r.trust)));
  let sigma = 0.3;
  for (let it = 1; it <= iters; it++) {
    const cands = Array.from({ length: Math.max(1, Math.floor(workers / seeds.length)) }, () => mutate(best, sigma));
    const evals = await Promise.all(cands.map(evaluate));
    let improved = false;
    evals.forEach((e, i) => {
      fs.appendFileSync(out, JSON.stringify({ iter: it, params: cands[i], ...e }) + '\n');
      if (e.score < bestEval.score) { best = cands[i]; bestEval = e; improved = true; }
    });
    sigma = improved ? Math.min(0.5, sigma * 1.2) : Math.max(0.03, sigma * 0.93);
    console.log(`iter ${it} best ${(bestEval.score / 360000).toFixed(3)} h sigma ${sigma.toFixed(2)} ${improved ? 'improved' : ''} (${((Date.now() - t0) / 60000).toFixed(1)} min)`);
  }
  console.log(JSON.stringify(best));
  fs.writeFileSync(path.join(__dirname, `best-${goal}.json`), JSON.stringify({ params: best, ...bestEval }, null, 1) + '\n');
}
main();
