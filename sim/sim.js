// Simulateur : charge le jeu (copie locale dans ../jeu) dans un contexte vm avec une page
// factice (domleger.js) et fait tourner ses minuteries sur une horloge virtuelle,
// aussi vite que le processeur le permet. Hasard à graine fixe : une partie se rejoue à l'identique.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { creerDocument } = require('./domleger');

function prng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const DOSSIER_JEU = path.join(__dirname, '..', 'jeu');

function creerJeu({ dossier = DOSSIER_JEU, graine = 1, sauvegarde = null } = {}) {
  const html = fs.readFileSync(path.join(dossier, 'index2.html'), 'utf8');
  const erreurs = [];
  let maintenant = 0, idSuivant = 1;
  const minuteries = new Map();
  const stockage = new Map(Object.entries(sauvegarde || {}));

  const ctx = {
    console: { log() {}, warn() {}, error: (...a) => erreurs.push(a.join(' ')) },
    setInterval: (fn, ms) => { const id = idSuivant++; ms = Math.max(1, ms | 0); minuteries.set(id, { fn, ms, proch: maintenant + ms, rep: true }); return id; },
    setTimeout: (fn, ms) => { const id = idSuivant++; ms = Math.max(0, ms | 0); minuteries.set(id, { fn, ms, proch: maintenant + ms, rep: false }); return id; },
    clearInterval: id => minuteries.delete(id), clearTimeout: id => minuteries.delete(id),
    localStorage: { getItem: k => (stockage.has(k) ? stockage.get(k) : null), setItem: (k, v) => stockage.set(k, String(v)),
      removeItem: k => stockage.delete(k), clear: () => stockage.clear() },
    Audio: function () { return { play() { return Promise.resolve(); }, pause() {}, addEventListener() {}, load() {} }; },
    gtag() {}, alert() {}, confirm: () => true,
    navigator: { userAgent: 'sim' }, location: { href: 'https://www.decisionproblem.com/paperclips/index2.html', reload() {} },
  };
  vm.createContext(ctx);
  ctx.window = ctx; ctx.self = ctx;
  const evalJeu = code => vm.runInContext(code, ctx);
  ctx.document = creerDocument(html, evalJeu, ctx);
  ctx.__rnd = prng(graine);
  ctx.__maintenant = () => maintenant;
  evalJeu('Math.random = __rnd; Date.now = () => __maintenant();');

  for (const f of ['combat.js', 'globals.js', 'projects.js', 'main.js']) {
    vm.runInContext(fs.readFileSync(path.join(dossier, f), 'utf8'), ctx, { filename: f });
  }

  function avancer(ms) { // exécute les minuteries dues jusqu'à maintenant+ms, dans l'ordre
    const fin = maintenant + ms;
    for (;;) {
      let p = null, pid = 0;
      for (const [id, m] of minuteries) if (!p || m.proch < p.proch) { p = m; pid = id; }
      if (!p || p.proch > fin) break;
      maintenant = p.proch;
      if (p.rep) p.proch += p.ms; else minuteries.delete(pid);
      if (p.ms === 16 && ctx.spaceFlag !== 1) continue; // animation du combat (combat.js) : sans effet avant l'espace
      try { p.fn(); } catch (e) { erreurs.push(String((e && e.stack) || e).split('\n').slice(0, 2).join(' | ')); }
    }
    maintenant = fin;
  }
  const el = id => ctx.document.getElementById(id);
  return {
    w: ctx, eval: evalJeu, avancer, erreurs, el,
    cliquer: id => { const e = el(id); return e ? e.click() : false; },
    temps: () => maintenant,
    stockage: () => Object.fromEntries(stockage),
  };
}

module.exports = { creerJeu, DOSSIER_JEU };

if (require.main === module) {
  const secondes = +(process.argv[2] || 60);
  const jeu = creerJeu();
  const t0 = Date.now();
  for (let s = 0; s < secondes * 10; s++) { jeu.cliquer('btnMakePaperclip'); jeu.avancer(100); }
  const w = jeu.w;
  console.log(JSON.stringify({ secondesJeu: secondes, msReelles: Date.now() - t0, ticks: w.ticks,
    clips: w.clips, funds: +w.funds.toFixed(2), wire: w.wire, unsold: w.unsoldClips,
    erreurs: [...new Set(jeu.erreurs)].slice(0, 8) }, null, 1));
}
