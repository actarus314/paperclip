// Reference simulator on jsdom (a full page): same virtual clock and seed as sim.js,
// about 30 times slower. Kept only for the parity check (parity.js).
'use strict';
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

function prng(seed) { // mulberry32, same as sim.js
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0; let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createGame({ dir, seed = 1 } = {}) {
  const html = fs.readFileSync(path.join(dir, 'index2.html'), 'utf8')
    .replace(/<script[\s\S]*?<\/script>/gi, ''); // scripts are loaded by hand below
  const vc = new VirtualConsole();
  const errors = [];
  vc.on('jsdomError', e => errors.push(String(e.message || e)));
  const dom = new JSDOM(html, {
    url: 'https://www.decisionproblem.com/paperclips/index2.html',
    runScripts: 'outside-only', pretendToBeVisual: false, virtualConsole: vc,
  });
  const w = dom.window;

  // Virtual clock
  let now = 0, nextId = 1;
  const timers = new Map();
  // combat.js animates the battle every 16 ms for the whole game; it has no effect before space
  const isCombat = fn => /UpdateGrid|ClearFrame/.test(String(fn));
  w.setInterval = (fn, ms) => { const id = nextId++; ms = Math.max(1, ms | 0); timers.set(id, { fn, ms, due: now + ms, repeat: true, combat: ms === 16 && isCombat(fn) }); return id; };
  w.setTimeout = (fn, ms) => { const id = nextId++; ms = Math.max(0, ms | 0); timers.set(id, { fn, ms, due: now + ms, repeat: false }); return id; };
  w.clearInterval = w.clearTimeout = id => timers.delete(id);
  w.Date.now = () => now;
  w.Math.random = prng(seed);
  w.HTMLCanvasElement.prototype.getContext = function () { // combat.js: fake drawing context
    return new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({})), set: (o, k, v) => ((o[k] = v), true) });
  };
  w.Audio = function () { return { play() { return Promise.resolve(); }, pause() {}, addEventListener() {} }; };
  w.gtag = () => {};

  for (const f of ['combat.js', 'globals.js', 'projects.js', 'main.js']) {
    w.eval(fs.readFileSync(path.join(dir, f), 'utf8') + `\n//# sourceURL=${f}`);
  }

  // Inline handlers (onclick="clipClick(1)") are not run by jsdom in this mode: run them as a browser would
  for (const e of w.document.querySelectorAll('[onclick]')) {
    const code = e.getAttribute('onclick');
    e.removeAttribute('onclick');
    e.addEventListener('click', () => w.eval(code));
  }

  function advance(ms) { // runs the timers due until now+ms, in order
    const end = now + ms;
    for (;;) {
      let t = null, tid = 0;
      for (const [id, x] of timers) if (!t || x.due < t.due) { t = x; tid = id; }
      if (!t || t.due > end) break;
      now = t.due;
      if (t.repeat) t.due += t.ms; else timers.delete(tid);
      if (t.ms === 16 && t.combat && (w.spaceFlag !== 1 || !(w.battles && w.battles.length))) continue; // combat animation: no effect before space nor without a battle
      try { t.fn(); } catch (e) { errors.push(String((e && e.stack) || e).split('\n').slice(0, 2).join(' | ')); }
    }
    now = end;
  }
  // Same as advance, but lets pending microtasks (MutationObserver callbacks, promises) run
  // after each timer, as a browser does between tasks. Needed by scripts that observe the page.
  async function advanceAsync(ms) {
    const end = now + ms;
    for (;;) {
      let t = null, tid = 0;
      for (const [id, x] of timers) if (!t || x.due < t.due) { t = x; tid = id; }
      if (!t || t.due > end) break;
      now = t.due;
      if (t.repeat) t.due += t.ms; else timers.delete(tid);
      if (t.ms === 16 && t.combat && (w.spaceFlag !== 1 || !(w.battles && w.battles.length))) continue;
      try { t.fn(now); } catch (e) { errors.push(String((e && e.stack) || e).split('\n').slice(0, 2).join(' | ')); }
      await null;
    }
    now = end;
  }
  w.requestAnimationFrame = cb => w.setTimeout(() => cb(now), 16);
  w.cancelAnimationFrame = id => timers.delete(id);
  return { w, advance, advanceAsync, errors, time: () => now };
}

module.exports = { createGame };
