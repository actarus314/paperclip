// Contrôle de parité : même graine, même conduite, jsdom (page complète) contre page factice.
// Toute variable numérique globale du jeu doit être identique après N secondes de jeu.
'use strict';
const leger = require('./sim');
const lourd = require('./sim-jsdom');
const secondes = +(process.argv[2] || 600);
const graine = +(process.argv[3] || 7);

function conduire(w, avancer) { // conduite simple qui traverse le début de partie
  for (let s = 0; s < secondes * 10; s++) {
    if (w.wire >= 1) w.clipClick(1);
    if (w.wire < 300 && w.funds >= w.wireCost) w.buyWire();
    if (w.autoClipperFlag === 1 && w.funds >= w.clipperCost + 30) w.makeClipper();
    if (w.unsoldClips > 300 && w.margin > 0.02) w.lowerPrice(); else if (w.unsoldClips < 50) w.raisePrice();
    avancer(100);
  }
}
const instantane = w => { const o = {}; for (const k of Object.keys(w)) { const v = w[k]; if (typeof v === 'number') o[k] = v; } return o; };

const a = leger.creerJeu({ graine });
conduire(a.w, a.avancer);
const b = lourd.creerJeu({ dossier: leger.DOSSIER_JEU, graine });
conduire(b.w, b.avancer);
const ia = instantane(a.w), ib = instantane(b.w);
const cles = Object.keys(ib).filter(k => k in ia);
const ecarts = cles.filter(k => !(Object.is(ia[k], ib[k])));
console.log(JSON.stringify({ secondes, graine, variablesComparees: cles.length, ecarts: ecarts.slice(0, 20).map(k => [k, ia[k], ib[k]]),
  clips: ia.clips, funds: ia.funds, erreursLeger: a.erreurs.length, erreursJsdom: b.erreurs.length }));
process.exit(ecarts.length ? 1 : 0);
