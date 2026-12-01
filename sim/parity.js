// Parity check: same seed, same driving policy, jsdom (full page) against the fake page.
// Every numeric global variable of the game must be identical after N seconds of play.
// Usage: node parity.js [seconds=600] [seed=7]; exit code 1 on any difference.
'use strict';
const light = require('./sim');
const full = require('./sim-jsdom');
const seconds = +(process.argv[2] || 600);
const seed = +(process.argv[3] || 7);

// Simple policy that goes through the early game, clicking the page's buttons as a bot does
// (a button disabled by the game ignores the click, in both pages).
function drive(w, click, advance) {
  for (let s = 0; s < seconds * 10; s++) {
    click('btnMakePaperclip');
    if (w.wire < 300 && w.funds >= w.wireCost) click('btnBuyWire');
    if (w.autoClipperFlag === 1 && w.funds >= w.clipperCost + 30) click('btnMakeClipper');
    if (w.unsoldClips > 300 && w.margin > 0.02) click('btnLowerPrice'); else if (w.unsoldClips < 50) click('btnRaisePrice');
    advance(100);
  }
}
const clickIn = doc => id => { const e = doc.getElementById(id); if (e && !e.disabled) e.click(); };
const snapshot = w => { const o = {}; for (const k of Object.keys(w)) { const v = w[k]; if (typeof v === 'number') o[k] = v; } return o; };

const a = light.createGame({ seed });
drive(a.w, clickIn(a.w.document), a.advance);
const b = full.createGame({ dir: light.GAME_DIR, seed });
drive(b.w, clickIn(b.w.document), b.advance);
const sa = snapshot(a.w), sb = snapshot(b.w);
const keys = Object.keys(sb).filter(k => k in sa);
const diffs = keys.filter(k => !Object.is(sa[k], sb[k]));
// Displayed text of every <span> with an id: what a bot reads on the page
const spanIds = [...b.w.document.querySelectorAll('span[id]')].map(e => e.id);
const textDiffs = spanIds.filter(id => { const x = a.el(id); const y = b.w.document.getElementById(id);
  return !x || x.textContent.trim() !== y.textContent.trim(); });
console.log(JSON.stringify({
  seconds, seed, comparedVariables: keys.length, diffs: diffs.slice(0, 20).map(k => [k, sa[k], sb[k]]),
  comparedSpans: spanIds.length, textDiffs: textDiffs.slice(0, 20).map(id => [id, a.el(id) && a.el(id).textContent, b.w.document.getElementById(id).textContent]),
  clips: sa.clips, funds: sa.funds, errorsLight: a.errors.length, errorsJsdom: b.errors.length,
}));
process.exit(diffs.length || textDiffs.length || a.errors.length || b.errors.length ? 1 : 0);
