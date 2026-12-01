// Simulator: loads the game (local copy in ../game) in a vm context with a fake page
// (lightdom.js) and runs its timers on a virtual clock, as fast as the processor allows.
// Fixed-seed randomness: a game replays identically.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createDocument } = require('./lightdom');

function prng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0; let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GAME_DIR = path.join(__dirname, '..', 'game');

function createGame({ dir = GAME_DIR, seed = 1, save = null } = {}) {
  const html = fs.readFileSync(path.join(dir, 'index2.html'), 'utf8');
  const errors = [];
  let now = 0, nextId = 1;
  const timers = new Map();
  const storage = new Map(Object.entries(save || {}));

  const ctx = {
    console: { log() {}, warn() {}, error: (...a) => errors.push(a.join(' ')) },
    setInterval: (fn, ms) => { const id = nextId++; ms = Math.max(1, ms | 0); timers.set(id, { fn, ms, due: now + ms, repeat: true }); return id; },
    setTimeout: (fn, ms) => { const id = nextId++; ms = Math.max(0, ms | 0); timers.set(id, { fn, ms, due: now + ms, repeat: false }); return id; },
    clearInterval: id => timers.delete(id), clearTimeout: id => timers.delete(id),
    localStorage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null), setItem: (k, v) => storage.set(k, String(v)),
      removeItem: k => storage.delete(k), clear: () => storage.clear(),
    },
    Audio: function () { return { play() { return Promise.resolve(); }, pause() {}, addEventListener() {}, load() {} }; },
    gtag() {}, alert() {}, confirm: () => true, addEventListener() {}, removeEventListener() {},
    navigator: { userAgent: 'sim' }, location: { href: 'https://www.decisionproblem.com/paperclips/index2.html', reload() {} },
  };
  vm.createContext(ctx);
  ctx.window = ctx; ctx.self = ctx;
  const evalGame = code => vm.runInContext(code, ctx);
  ctx.document = createDocument(html, evalGame, ctx);
  ctx.__rnd = prng(seed);
  ctx.__now = () => now;
  evalGame('Math.random = __rnd; Date.now = () => __now();');

  for (const f of ['combat.js', 'globals.js', 'projects.js', 'main.js']) {
    vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
  }

  function advance(ms) { // runs the timers due until now+ms, in order
    const end = now + ms;
    for (;;) {
      let t = null, tid = 0;
      for (const [id, x] of timers) if (!t || x.due < t.due) { t = x; tid = id; }
      if (!t || t.due > end) break;
      now = t.due;
      if (t.repeat) t.due += t.ms; else timers.delete(tid);
      // combat animation (combat.js, every 16 ms): no effect on the game before space, nor while no battle runs
      if (t.ms === 16 && (ctx.spaceFlag !== 1 || !(ctx.battles && ctx.battles.length))) continue;
      try { t.fn(); } catch (e) { errors.push(String((e && e.stack) || e).split('\n').slice(0, 2).join(' | ')); }
    }
    now = end;
  }
  const el = id => ctx.document.getElementById(id);
  return {
    w: ctx, eval: evalGame, advance, errors, el,
    click: id => { const e = el(id); return e ? e.click() : false; },
    time: () => now,
    storage: () => Object.fromEntries(storage),
  };
}

module.exports = { createGame, GAME_DIR };

if (require.main === module) {
  const seconds = +(process.argv[2] || 60);
  const game = createGame();
  const t0 = Date.now();
  for (let s = 0; s < seconds * 10; s++) { game.click('btnMakePaperclip'); game.advance(100); }
  const w = game.w;
  console.log(JSON.stringify({
    gameSeconds: seconds, realMs: Date.now() - t0, ticks: w.ticks,
    clips: w.clips, funds: +w.funds.toFixed(2), wire: w.wire, unsold: w.unsoldClips,
    errors: [...new Set(game.errors)].slice(0, 8),
  }, null, 1));
}
