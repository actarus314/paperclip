// Simulateur : charge le jeu (copie locale) dans jsdom et fait tourner ses minuteries
// sur une horloge virtuelle, plus vite que le temps réel. Hasard graine fixe.
'use strict';
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

function prng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function creerJeu({ dossier, graine = 1 } = {}) {
  const html = fs.readFileSync(path.join(dossier, 'index2.html'), 'utf8')
    .replace(/<script[\s\S]*?<\/script>/gi, ''); // scripts chargés à la main
  const vc = new VirtualConsole();
  const erreurs = [];
  vc.on('jsdomError', e => erreurs.push(String(e.message || e)));
  const dom = new JSDOM(html, { url: 'https://www.decisionproblem.com/paperclips/index2.html',
    runScripts: 'outside-only', pretendToBeVisual: false, virtualConsole: vc });
  const w = dom.window;

  // Horloge virtuelle
  let maintenant = 0, idSuivant = 1;
  const minuteries = new Map();
  w.setInterval = (fn, ms) => { const id = idSuivant++; ms = Math.max(1, ms | 0);
    minuteries.set(id, { fn, ms, proch: maintenant + ms, rep: true }); return id; };
  w.setTimeout = (fn, ms) => { const id = idSuivant++; ms = Math.max(0, ms | 0);
    minuteries.set(id, { fn, ms, proch: maintenant + ms, rep: false }); return id; };
  w.clearInterval = w.clearTimeout = id => minuteries.delete(id);
  w.Date.now = () => maintenant;
  w.Math.random = prng(graine);
  w.HTMLCanvasElement.prototype.getContext = function () { // combat.js : contexte factice
    return new Proxy({}, { get: (o, k) => k in o ? o[k] : () => ({}), set: (o, k, v) => (o[k] = v, true) });
  };
  w.Audio = function () { return { play() { return Promise.resolve(); }, pause() {}, addEventListener() {} }; };
  w.gtag = () => {};

  for (const f of ['combat.js', 'globals.js', 'projects.js', 'main.js']) {
    w.eval(fs.readFileSync(path.join(dossier, f), 'utf8') + `\n//# sourceURL=${f}`);
  }

  function avancer(ms) { // exécute les minuteries dues jusqu'à maintenant+ms, dans l'ordre
    const fin = maintenant + ms;
    for (;;) {
      let prochaine = null;
      for (const [id, m] of minuteries) if (!prochaine || m.proch < prochaine[1].proch) prochaine = [id, m];
      if (!prochaine || prochaine[1].proch > fin) break;
      const [id, m] = prochaine;
      maintenant = m.proch;
      if (m.rep) m.proch += m.ms; else minuteries.delete(id);
      if (m.ms === 16 && w.spaceFlag !== 1) continue; // combat.js : inutile avant l'espace
      try { m.fn(); } catch (e) { erreurs.push(String(e && e.stack || e).split('\n').slice(0, 2).join(' | ')); }
    }
    maintenant = fin;
  }
  return { w, avancer, erreurs, temps: () => maintenant };
}

module.exports = { creerJeu };  // version jsdom, gardée pour le contrôle de parité

if (require.main === module) {
  const dossier = process.argv[2] || path.join(__dirname, '..', 'jeu');
  const secondes = +(process.argv[3] || 60);
  const jeu = creerJeu({ dossier });
  const t0 = Date.now();
  // essai : clic à la main 10 fois par seconde de jeu
  for (let s = 0; s < secondes * 10; s++) {
    if (jeu.w.wire >= 1) jeu.w.clipClick(1);
    jeu.avancer(100);
  }
  const w = jeu.w;
  console.log(JSON.stringify({ secondesJeu: secondes, msReelles: Date.now() - t0, ticks: w.ticks,
    clips: w.clips, funds: +w.funds.toFixed(2), wire: w.wire, unsold: w.unsoldClips,
    erreurs: [...new Set(jeu.erreurs)].slice(0, 8) }, null, 1));
}
