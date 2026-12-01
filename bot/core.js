// paperclip bot — core. Runs in the game page (userscript) or in the simulator (sim/run-bot.js).
// It reads the game's global variables and clicks the game's buttons; it never writes a game
// variable, except through the game's own cheat functions when a cheat is enabled (none by default).
// Every decision is computed from the game's formulas (see dev/contexte.md and the comments below),
// and every tunable number is in PARAMS, so that the simulator can search for the best values.
(function () {
  'use strict';
  if (window.__paperclip && window.__paperclip.running) return;

  const DEFAULTS = {
    aps: 30,               // actions per second (clicks), the human-like default; 0 = unlimited
    burst: 10,             // actions that may accumulate when idle
    manualUntil: 15,       // click "Make Paperclip" by hand while autoclippers < this
    manualPerTick: 100,    // with aps = 0 (unlimited), hand clicks per 100 ms
    stockDrainSeconds: 20, // pricing: sell the unsold stock over this many seconds on top of production
    wireLowSeconds: 4,     // buy wire at any price when it covers less than this many seconds
    wireHighSeconds: 60,   // buy cheap wire while it covers less than this many seconds
    wireCheap: 3,          // "cheap" = wire cost at least this much below the base price
    wireReserve: 1.5,      // keep this many wire purchases in funds before buying anything else
    minMargin: 0.05,       // below this price the market is the limit: buy marketing before more production
    megaVsClipper: 1,      // weight of megaclippers against autoclippers (clips per second per dollar)
    opsFull: 0.98,         // operations at this share of memory count as full
    memEvery: 4,           // at most this many processors per memory
    minProc: 8,            // with this many processors, memory grows for the next project even before operations are full
    opsReserveTourney: 0,  // ops kept aside (thousands) when starting a tournament
    maxPhotonicChips: 10,
    releaseAtOnce: true,   // buy "Release the HypnoDrones" as soon as it is affordable
    invest: true,
    investRisk: 'hi',      // investStrat option: low, med, hi
    investFrom: 0.52,      // deposit only once the expected gain per trade (stockGainThreshold) reaches this
    investKeep: 2,         // keep this many purchases of the next machine or marketing in funds
    investUpgradeShare: 0.5, // spend at most this share of spare yomi on investment-engine upgrades
    yomiBuffer: 2000,      // tournaments run until yomi covers the wanted projects plus this
    cheats: {},            // e.g. { trust: true } — none by default
  };
  const PARAMS = Object.assign({}, DEFAULTS, window.__paperclipParams || {});

  const g = window;
  const $ = id => document.getElementById(id);
  const stats = { actions: 0, byKind: {}, stages: {}, log: [] };
  const note = (kind, n = 1) => { stats.actions += n; stats.byKind[kind] = (stats.byKind[kind] || 0) + n; };
  const log = msg => { stats.log.push(`${g.ticks}: ${msg}`); if (stats.log.length > 400) stats.log.shift(); };

  // ---- action budget: clicks are paid from a bucket refilled at `aps` per second ----
  let budget = PARAMS.burst;
  const unlimited = !PARAMS.aps;
  const canAct = () => unlimited || budget >= 1;
  function click(id, kind) {
    const e = typeof id === 'string' ? $(id) : id;
    if (!e || e.disabled || !canAct()) return false;
    e.click(); if (!unlimited) budget -= 1; note(kind || (e.id || 'click'));
    return true;
  }
  const shown = id => { const e = $(id); return !!e && e.style.display !== 'none'; };

  // ---- market model (main.js: demand, sales every 100 ms) ----
  // demand = 0.8 / margin * K, with K = marketing * effectiveness * boosts; every 100 ms a sale happens
  // with probability min(1, demand/100), of floor(0.7 * demand^1.15) clips.
  const marketK = () => (g.margin > 0 ? g.demand * g.margin / 0.8 : 0);
  function salesPerSec(m, K) {
    const d = 0.8 / m * K;
    return 10 * Math.min(1, d / 100) * Math.floor(0.7 * Math.pow(d, 1.15));
  }
  // clips produced per second by machines (main loop every 10 ms)
  const machineRate = () => 100 * (g.clipperBoost * g.clipmakerLevel / 100 + g.megaClipperBoost * g.megaClipperLevel * 5);
  // highest margin whose expected sales reach the target rate (cents grid, as the game's buttons)
  function bestMargin(target, K) {
    if (K <= 0) return g.margin;
    if (target <= 0) return Math.max(0.01, g.margin);
    let lo = 1, hi = 10000; // cents
    if (salesPerSec(0.01, K) < target) return 0.01;
    while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (salesPerSec(mid / 100, K) >= target) lo = mid; else hi = mid - 1; }
    return lo / 100;
  }
  // revenue per second at equilibrium for production p and market K, net of wire
  function revenueRate(p, K) {
    if (p <= 0 || K <= 0) return 0;
    const m = bestMargin(p, K);
    const wireUnit = g.wireCost / g.wireSupply;
    return Math.min(p, salesPerSec(m, K)) * Math.max(0, m - wireUnit);
  }

  // ---- modules ----
  let manualRate = 0; // clips per second made by hand by this bot (measured)
  let manualThisSecond = 0, secondTick = 0;

  function pricing() {
    if (g.humanFlag !== 1) return;
    const K = marketK();
    const prod = machineRate() + manualRate;
    const target = prod + g.unsoldClips / PARAMS.stockDrainSeconds;
    const m = bestMargin(target, K);
    let diff = Math.round((m - g.margin) * 100);
    while (diff > 0 && click('btnRaisePrice', 'price')) diff--;
    while (diff < 0 && g.margin > 0.01 && click('btnLowerPrice', 'price')) diff++;
  }

  function wire() {
    if (g.humanFlag !== 1) return;
    const use = Math.max(1, machineRate() + manualRate);
    const covers = g.wire / use;
    const cheap = g.wireCost <= g.wireBasePrice - PARAMS.wireCheap;
    if ((covers < PARAMS.wireLowSeconds || (cheap && covers < PARAMS.wireHighSeconds)) && g.funds >= g.wireCost) click('btnBuyWire', 'wire');
  }

  function manual() {
    if (g.humanFlag !== 1 || g.wire < 1 || g.clipmakerLevel >= PARAMS.manualUntil) return;
    let n = 0;
    while (canAct() && g.wire >= 1 && (!unlimited || n < PARAMS.manualPerTick)) { if (!click('btnMakePaperclip', 'manual')) break; manualThisSecond++; n++; }
  }

  // production and marketing. In phase 1 clips are the goal (trust comes from clip milestones) and
  // money is the means: more machines while the market absorbs them at a fair price, marketing when
  // the price that clears production falls under minMargin.
  function production() {
    if (g.humanFlag !== 1) return;
    const K = marketK(); const p = machineRate() + manualRate;
    const reserve = g.wireCost * PARAMS.wireReserve;
    const spare = g.funds - reserve;
    const m = bestMargin(p, K);
    if (m < PARAMS.minMargin) { if (g.adCost <= spare) click('btnExpandMarketing', 'marketing'); return; }
    const options = [];
    if (g.autoClipperFlag === 1) options.push({ id: 'btnMakeClipper', cost: g.clipperCost, gain: g.clipperBoost });
    if (g.megaClipperFlag === 1) options.push({ id: 'btnMakeMegaClipper', cost: g.megaClipperCost, gain: 500 * g.megaClipperBoost * PARAMS.megaVsClipper });
    if (!options.length) return;
    options.sort((a, b) => b.gain / b.cost - a.gain / a.cost);
    if (options[0].cost <= spare) click(options[0].id, 'machine');
  }

  // processors and memory. Processors make operations (10 per processor per second) and creativity;
  // memory caps operations (1,000 each). Memory is added only when operations are full and a wanted
  // project costs more than the cap; otherwise processors, with one memory every memEvery processors.
  const opsCost = pr => { const m = /([\d,]+) ops/.exec(pr.priceTag || ''); return m ? +m[1].replace(/,/g, '') : 0; };
  // the cheapest wanted project that does not fit in memory: memory grows just enough for it
  function nextAboveCap() {
    const cap = g.memory * 1000;
    let next = Infinity;
    for (const pr of g.activeProjects || []) { const c = opsCost(pr); if (wanted(pr) && c > cap) next = Math.min(next, c); }
    if (g.strategyEngineFlag === 1 && g.tourneyCost > cap) next = Math.min(next, g.tourneyCost);
    return next;
  }
  function compute() {
    if (g.humanFlag !== 1) return;
    if (g.trust - g.processors - g.memory <= 0) return;
    const cap = g.memory * 1000;
    const next = nextAboveCap();
    // the binding constraint decides: operations full and a project above the cap -> memory; else processors
    const full = g.operations >= cap * PARAMS.opsFull;
    if ((next < Infinity && (full || g.processors >= PARAMS.minProc)) || g.processors >= g.memory * PARAMS.memEvery) click('btnAddMem', 'mem');
    else click('btnAddProc', 'proc');
  }

  // projects: any affordable wanted project, cheapest in ops first
  const SKIP = new Set(['projectButton2', 'projectButton219', 'projectButton218', 'projectButton217']);
  let photonic = 0;
  function wanted(pr) {
    if (SKIP.has(pr.id)) return false;
    if (pr.id === 'projectButton51') return photonic < PARAMS.maxPhotonicChips;
    if (pr.id === 'projectButton35') return PARAMS.releaseAtOnce;
    if (pr.id === 'projectButton147' || pr.id === 'projectButton148') return pr.id === 'projectButton148'; // reject the offer: the game ends
    return true;
  }
  function projects() {
    const list = (g.activeProjects || []).filter(pr => wanted(pr) && pr.cost());
    list.sort((a, b) => opsCost(a) - opsCost(b));
    for (const pr of list) {
      const e = $(pr.id);
      if (e && !e.disabled && click(e, 'project')) {
        if (pr.id === 'projectButton51') photonic++;
        log('project ' + pr.title.trim());
        return;
      }
    }
  }

  // quantum computing: a click adds ops only while the chips' sum is positive
  function quantum() {
    if (g.qFlag !== 1 || !g.qChips || !g.qChips[0] || g.qChips[0].active !== 1) return;
    let q = 0; for (const c of g.qChips) if (c.active) q += c.value;
    if (q > 0 && g.operations < g.memory * 1000) click('btnQcompute', 'quantum');
  }

  const yomiCost = pr => { const m = /([\d,]+) yomi/i.exec(pr.priceTag || ''); return m ? +m[1].replace(/,/g, '') : 0; };
  const creatCost = pr => { const m = /([\d,]+) creat/i.exec(pr.priceTag || ''); return m ? +m[1].replace(/,/g, '') : 0; };
  function yomiShort() {
    let need = PARAMS.yomiBuffer;
    for (const pr of g.activeProjects || []) if (wanted(pr)) need += yomiCost(pr);
    return need - g.yomi;
  }

  // investments: the expected gain of a trade grows with each engine upgrade (stockGainThreshold,
  // 0.5 = break-even); deposit spare funds once it is positive, withdraw for a project paid in dollars.
  const dollarCost = pr => { const m = /\$([\d,]+)/.exec(pr.priceTag || ''); return m ? +m[1].replace(/,/g, '') : (pr.id === 'projectButton40b' ? g.bribe : 0); };
  function investments() {
    if (!PARAMS.invest || g.investmentEngineFlag !== 1 || g.humanFlag !== 1) return;
    const sel = $('investStrat');
    if (sel && sel.value !== PARAMS.investRisk) { sel.value = PARAMS.investRisk; note('invest'); }
    const spareYomi = g.yomi - Math.max(0, yomiShort() + g.yomi - PARAMS.yomiBuffer);
    if (g.investUpgradeCost <= spareYomi * PARAMS.investUpgradeShare) click('btnImproveInvestments', 'invest');
    // a project paid in dollars that the bank can pay: withdraw
    const dollars = (g.activeProjects || []).filter(pr => wanted(pr) && dollarCost(pr) > 0).map(dollarCost);
    const goal = dollars.length ? Math.min(...dollars) : 0;
    if (goal && g.funds < goal && g.funds + g.bankroll >= goal) { click('btnWithdraw', 'invest'); return; }
    const keep = PARAMS.investKeep * Math.max(g.adCost, g.megaClipperFlag === 1 ? g.megaClipperCost : g.clipperCost) + g.wireCost * PARAMS.wireReserve;
    if ((g.stockGainThreshold >= PARAMS.investFrom || g.portTotal < 10000) && g.funds - keep > 1000 && !(goal && g.funds + g.bankroll >= goal)) click('btnInvest', 'invest');
  }

  // tournaments: the strategy is read only when the tournament ends (main.js, declareWinner),
  // so the bot keeps the leading strategy selected and always picks the winner.
  function tournaments() {
    if (g.strategyEngineFlag !== 1) return;
    if (g.tourneyInProg === 1) {
      let best = 0;
      for (let i = 1; i < g.strats.length; i++) if (g.strats[i].currentScore > g.strats[best].currentScore) best = i;
      const sel = $('stratPicker');
      if (sel && String(sel.value) !== String(best)) { sel.value = String(best); note('strategy'); }
      if ($('btnRunTournament') && !$('btnRunTournament').disabled) click('btnRunTournament', 'tourney');
      return;
    }
    if (g.autoTourneyFlag === 1 && g.autoTourneyStatus === 1) return;
    const cap = g.memory * 1000, full = g.operations >= cap * PARAMS.opsFull;
    // ops waited for by a wanted project that fits in memory: do not spend them on a tournament
    const waiting = (g.activeProjects || []).some(pr => wanted(pr) && !pr.cost() && opsCost(pr) <= cap
      && opsCost(pr) > g.operations - g.tourneyCost && yomiCost(pr) <= g.yomi && creatCost(pr) <= g.creativity);
    // full operations with nothing above the cap would be wasted: spend them on yomi
    if ((yomiShort() > 0 || (full && nextAboveCap() === Infinity)) && !waiting && g.operations >= g.tourneyCost + PARAMS.opsReserveTourney * 1000) click('btnNewTournament', 'tourney');
  }

  function stages() {
    const s = stats.stages;
    if (!('phase2' in s) && g.humanFlag === 0) { s.phase2 = g.ticks; log('phase 2'); }
    if (!('space' in s) && g.spaceFlag === 1) { s.space = g.ticks; log('space'); }
    if (!('end' in s) && g.milestoneFlag >= 15) { s.end = g.ticks; log('end'); }
  }

  const MODULES = { projects, tournaments, investments, quantum, compute, pricing, wire, production, manual };
  const modes = Object.fromEntries(Object.keys(MODULES).map(k => [k, 'auto']));

  function step() {
    if (!unlimited) budget = Math.min(PARAMS.burst, budget + PARAMS.aps / 10);
    if (++secondTick >= 10) { manualRate = manualThisSecond; manualThisSecond = 0; secondTick = 0; }
    stages();
    for (const [name, fn] of Object.entries(MODULES)) {
      if (modes[name] !== 'auto') continue;
      try { fn(); } catch (e) { log(`error in ${name}: ${e.message}`); }
    }
  }

  const handle = setInterval(step, 100);
  window.__paperclip = {
    running: true, params: PARAMS, modes, stats: () => stats,
    stop() { clearInterval(handle); this.running = false; },
    model: { marketK, salesPerSec, bestMargin, revenueRate, machineRate },
  };
})();
