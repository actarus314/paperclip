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
    memEvery: 1,           // at most this many processors per memory (measured 01/12: 1 beats 4)
    minProc: 6,            // with this many processors, memory grows for the next project even before operations are full (speedrun rule: 6 processors, then memory)
    opsReserveTourney: 0,  // ops kept aside (thousands) when starting a tournament
    maxPhotonicChips: 10,
    quantumAboveCap: true, // click the quantum computer even when operations are at the memory cap
    maxClippers: 1000,     // stop buying autoclippers at this level (speedrunners stop at 75)
    releaseAtOnce: true,   // buy "Release the HypnoDrones" as soon as it is affordable...
    releaseMinClips: 1.5e8, // ...and the clip stock (unusedClips) pays the first factory (100 million) and drones
    invest: true,
    investRisk: 'hi',      // investStrat option: low, med, hi
    investFrom: 0.52,      // deposit only once the expected gain per trade (stockGainThreshold) reaches this
    investKeep: 2,         // keep this many purchases of the next machine or marketing in funds
    investUpgradeShare: 0.5, // spend at most this share of spare yomi on investment-engine upgrades
    yomiBuffer: 2000,      // tournaments run until yomi covers the wanted projects plus this
    // phase 2 (Earth): unusedClips pay for drones (matter -> wire), factories (wire -> clips) and power
    slider: 100,           // swarm slider: 0 = all work (x2 production, no gifts), 200 = all think (gifts)
    sliderLate: 150,       // slider once the Earth's matter is gone (only gifts matter then)
    powerMargin: 0.1,      // keep farm supply this share above power demand
    droneRatio: 1.3,       // keep harvesters and wire drones within this ratio (1.5 disorganizes the swarm)
    wireStockSeconds: 2,   // buy a factory while the wire stock covers this many seconds of factories
    spaceMemory: 120,      // memory wanted before Space Exploration (120,000 ops)
    batteryForSpace: 1000, // batteries once the matter is gone: Space Exploration needs 10 million stored
    // phase 3 (space): probe design shares of the probe trust, before and after combat matters
    probeFac: 1, probeHarv: 1, probeWire: 1, // points kept on the matter pipeline
    probeCombat: 4,        // points on combat once drifters exceed warAt (without them battles are lost and probes stall)
    warAt: 1e6,
    launchProbes: 3000,
    exploreAt: 4e32,       // probes from which every point goes to speed and exploration (Zurd: ~400 nonillion)
    yomiKeepSpace: 0,      // yomi kept aside in space (the rest buys probe trust)
    skipProjects: ['projectButton118', 'projectButton128'],
    cheats: null,          // targeted cheats, off by default: { after: seconds } calls the game's own cheat
                           // function for the one resource a wanted project has been missing that long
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
    if (g.autoClipperFlag === 1 && g.clipmakerLevel < PARAMS.maxClippers) options.push({ id: 'btnMakeClipper', cost: g.clipperCost, gain: g.clipperBoost });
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
  // never wanted: Beg for More Wire (costs trust), Xavier Re-initialization, Limerick (cont.), Quantum
  // Temporal Reversion; and, by default, the creativity sinks AutoTourney and Strategic Attachment, which
  // compete with Name the Battles (honor, hence probe trust) for creativity (Zurd: never AutoTourney)
  const SKIP = new Set(['projectButton2', 'projectButton219', 'projectButton218', 'projectButton217', ...PARAMS.skipProjects]);
  let photonic = 0;
  function wanted(pr) {
    if (SKIP.has(pr.id)) return false;
    if (pr.id === 'projectButton51') return photonic < PARAMS.maxPhotonicChips;
    if (pr.id === 'projectButton35') return PARAMS.releaseAtOnce && g.unusedClips >= PARAMS.releaseMinClips;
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
    // above the memory cap the gain goes to temporary operations, which fade: still worth a click
    if (q > 0 && (PARAMS.quantumAboveCap || g.operations < g.memory * 1000)) click('btnQcompute', 'quantum');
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
    // keep only what the next machines and wire need; marketing waits for the bank like the rest
    const keep = PARAMS.investKeep * (g.megaClipperFlag === 1 ? g.megaClipperCost : g.clipperCost) + g.wireCost * PARAMS.wireReserve;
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

  // ---- phase 2: Earth ----
  // Buy with unusedClips: power first (production stops without it), then the bottleneck of the
  // chain harvesters -> wire drones -> factories, keeping the two drone kinds close to each other.
  // bulk buttons (x10, x100, x1000) buy as many as the clips allow, ignoring any reserve, and the game's
  // displayed bulk prices can be stale: the bot computes the bulk price itself from the game's cost formula
  // the next unit costs the game's current price; the following ones follow its formula
  const bulkCost = (cur, level, n, exp, mult) => { let c = cur; for (let k = 2; k <= n; k++) c += Math.pow(level + k, exp) * mult; return c; };
  // Space Exploration costs 5 octillion clips out of the 6 octillion the Earth holds: what is spent
  // must leave enough clips once the remaining matter, acquired matter and wire are made into clips
  const spaceReserve = () => Math.max(0, 5e27 - (g.availableMatter + g.acquiredMatter + g.wire));
  const earthMoney = () => g.unusedClips - (g.factoryLevel === 0 ? g.factoryCost : 0) - spaceReserve();
  function buyBulk(kind, cur, level, exp, mult, sizes) { // sizes: [[n, buttonId], ...] largest first
    const money = earthMoney();
    for (const [n, id] of sizes) if ($(id) && money >= bulkCost(cur, level, n, exp, mult)) return click(id, kind);
    return false;
  }
  const buyHarv = () => buyBulk('drone', g.harvesterCost, g.harvesterLevel, 2.25, 1e6, [[1000, 'btnHarvesterx1000'], [100, 'btnHarvesterx100'], [10, 'btnHarvesterx10'], [1, 'btnMakeHarvester']]);
  const buyWireDrone = () => buyBulk('drone', g.wireDroneCost, g.wireDroneLevel, 2.25, 1e6, [[1000, 'btnWireDronex1000'], [100, 'btnWireDronex100'], [10, 'btnWireDronex10'], [1, 'btnMakeWireDrone']]);
  const buyFarm = () => buyBulk('farm', g.farmCost, g.farmLevel, 2.78, 1e8, [[100, 'btnFarmx100'], [10, 'btnFarmx10'], [1, 'btnMakeFarm']]);
  const buyBattery = () => buyBulk('battery', g.batteryCost, g.batteryLevel, 2.54, 1e7, [[100, 'btnBatteryx100'], [10, 'btnBatteryx10'], [1, 'btnMakeBattery']]);
  const powerOn = () => !!(g.project127 && g.project127.flag === 1); // Power Grid
  function earth() {
    if (g.humanFlag !== 0 || g.spaceFlag !== 0) return;
    const supply = g.farmLevel * g.farmRate / 100;
    const demand = (g.harvesterLevel + g.wireDroneLevel) * g.dronePowerRate / 100 + g.factoryLevel * g.factoryPowerRate / 100;
    // without power nothing produces: when supply would not cover the machines plus one more drone,
    // the clips go to farms, and nothing else is bought until a farm is affordable
    const nextDemand = demand + 2 * g.dronePowerRate / 100;
    if (powerOn() && supply < nextDemand * (1 + PARAMS.powerMargin)) { buyFarm(); return; }
    if (g.availableMatter <= 0) {
      if (powerOn() && g.batteryLevel < PARAMS.batteryForSpace) {
        buyBattery();
      }
      return;
    }
    // only factories make clips in phase 2, and clips pay for everything: the first factory comes first
    if (g.factoryLevel === 0) {
      if (g.factoryFlag === 1 && g.unusedClips >= g.factoryCost) click('btnMakeFactory', 'factory');
      if (g.unusedClips < g.factoryCost + g.harvesterCost + g.wireDroneCost) return; // keep the clips for it
    }
    // factories consume wire: buy one while the wire stock covers wireStockSeconds of their use
    const factoryUse = Math.max(1, g.powMod) * g.factoryLevel * g.factoryRate * 100;
    if (g.factoryFlag === 1 && (g.factoryLevel === 0 || g.wire > factoryUse * PARAMS.wireStockSeconds)) {
      if (earthMoney() >= g.factoryCost) click('btnMakeFactory', 'factory');
      return; // wire is piling up: factories are the bottleneck, save the clips for the next one
    }
    const h = g.harvesterLevel, wd = g.wireDroneLevel;
    const wantHarv = g.harvesterFlag === 1 && (h + 1) / (wd + 1) < PARAMS.droneRatio && (g.acquiredMatter < 1 || h <= wd);
    if (wantHarv) buyHarv();
    else if (g.wireDroneFlag === 1 && (wd + 1) / (h + 1) < PARAMS.droneRatio) buyWireDrone();
  }

  // the swarm: slider, boredom (creativity) and disorganization (yomi); gifts go to memory, then processors
  function swarm() {
    if (g.humanFlag !== 0) return;
    if (g.swarmFlag === 1) {
      const sl = $('slider');
      const want = String(g.availableMatter <= 0 && g.spaceFlag === 0 ? PARAMS.sliderLate : PARAMS.slider);
      if (sl && sl.value !== want) { sl.value = want; note('slider'); }
      // entertaining costs creativity (10,000 more each time): only what wanted projects do not wait for
      let creatNeed = 0;
      for (const pr of g.activeProjects || []) if (wanted(pr)) creatNeed = Math.max(creatNeed, creatCost(pr));
      if (g.boredomFlag === 1 && g.creativity >= g.entertainCost + creatNeed) click('btnEntertainSwarm', 'swarm');
      if (g.disorgFlag === 1 && g.yomi >= g.synchCost) click('btnSynchSwarm', 'swarm');
    }
    if (g.swarmGifts > 0) {
      // before space: memory up to Space Exploration (120,000 ops); then the binding constraint, as in
      // phase 1: memory only when operations are full and a wanted project does not fit, else processors
      // (creativity grows with processors, and honor waits for Name the Battles at 225,000 creativity)
      const full = g.operations >= g.memory * 1000 * PARAMS.opsFull;
      if (g.spaceFlag === 0 && g.memory < PARAMS.spaceMemory) click('btnAddMem', 'mem');
      else if (full && nextAboveCap() < Infinity) click('btnAddMem', 'mem');
      else click('btnAddProc', 'proc');
    }
  }

  // ---- phase 3: space ----
  const STATS = ['speed', 'nav', 'rep', 'haz', 'fac', 'harv', 'wire', 'combat'];
  const VAR = { speed: 'probeSpeed', nav: 'probeNav', rep: 'probeRep', haz: 'probeHaz', fac: 'probeFac', harv: 'probeHarv', wire: 'probeWire', combat: 'probeCombat' };
  const BTN = s => s[0].toUpperCase() + s.slice(1);
  function space() {
    if (g.spaceFlag !== 1) return;
    // probe trust bought with yomi, max trust with honor
    if (g.yomi - PARAMS.yomiKeepSpace >= g.probeTrustCost && g.probeTrust < g.maxTrust) click('btnIncreaseProbeTrust', 'probe');
    if (g.honor >= g.maxTrustCost) click('btnIncreaseMaxTrust', 'probe');
    // design. Found matter is converted at once (harvesters, wire drones and factories keep up with
    // one point each), so phase 3 is a race of probe growth: per second, replication adds 0.005 x rep
    // of the probes, hazards remove 1/(3 haz^1.6 + 1) (half after Elliptic Hull Polytopes) and drift
    // removes 1e-4 x trust^1.2. Replication and hazard share the points that maximize the net growth;
    // near the end, exploration (speed x nav) takes over.
    const target = { speed: 1, nav: 1, rep: 0, haz: 0, fac: PARAMS.probeFac, harv: PARAMS.probeHarv, wire: PARAMS.probeWire, combat: 0 };
    const war = g.drifterCount > PARAMS.warAt && g.project131 && g.project131.flag === 1;
    if (war) target.combat = PARAMS.probeCombat;
    let rest = g.probeTrust - STATS.reduce((a, k) => a + target[k], 0);
    if (g.probeCount >= PARAMS.exploreAt) { // the end: put everything on exploration
      const half = Math.floor(rest / 2); target.speed += half; target.nav += rest - half; rest = 0;
      target.rep = 0; target.haz = 0;
    } else if (rest > 0) {
      const hull = g.project129 && g.project129.flag === 1 ? 0.5 : 1;
      let bestH = 0, bestG = -Infinity;
      for (let h = 0; h <= rest; h++) { const gr = 0.005 * (rest - h) - hull / (3 * Math.pow(h, 1.6) + 1); if (gr > bestG) { bestG = gr; bestH = h; } }
      target.haz = bestH; target.rep = rest - bestH;
    }
    for (const k of STATS) if (g[VAR[k]] > target[k]) { click('btnLowerProbe' + BTN(k), 'design'); return; }
    for (const k of STATS) if (g[VAR[k]] < target[k] && (k !== 'combat' || $('btnRaiseProbeCombat'))) { if (click('btnRaiseProbe' + BTN(k), 'design')) return; }
    // launch the first probes by hand (Zurd: 3,000, more is useless); they then replicate
    // and relaunch whenever none is left (a lost war can wipe them out: nothing else would restart them)
    if ((g.probeLaunchLevel < PARAMS.launchProbes || g.probeCount < 1) && g.unusedClips >= g.probeCost * 2) click('btnMakeProbe', 'probe');
  }

  // ---- targeted cheats (decision of 01/12/2026): only the game's own cheat functions, only for the
  // one resource a wanted project has waited for longer than cheats.after seconds; every use counted
  const waitingSince = {};
  stats.cheats = {};
  function cheats() {
    if (!PARAMS.cheats) return;
    const after = (PARAMS.cheats.after || 60) * 100; // in ticks
    const missing = [];
    for (const pr of g.activeProjects || []) {
      if (!wanted(pr) || pr.cost()) continue;
      const need = [];
      if (opsCost(pr) > g.operations) need.push(opsCost(pr) > g.memory * 1000 ? null : 'ops');
      if (yomiCost(pr) > g.yomi) need.push('yomi');
      if (creatCost(pr) > g.creativity) need.push('creat');
      if (/Trust\)|Trust,|\d+ Trust/i.test(pr.priceTag || '') || pr.id === 'projectButton35') need.push('trust');
      if (need.length === 1 && need[0]) missing.push(need[0]);
    }
    for (const r of ['ops', 'yomi', 'creat', 'trust']) {
      if (!missing.includes(r)) { delete waitingSince[r]; continue; }
      if (waitingSince[r] === undefined) waitingSince[r] = g.ticks;
      if (g.ticks - waitingSince[r] >= after) {
        const fn = { ops: 'cheatOps', yomi: 'cheatYomi', creat: 'cheatCreat', trust: 'cheatTrust' }[r];
        if (typeof g[fn] === 'function') { g[fn](); stats.cheats[r] = (stats.cheats[r] || 0) + 1; log('cheat ' + r); }
        waitingSince[r] = g.ticks;
      }
    }
  }

  function stages() {
    const s = stats.stages;
    if (!('phase2' in s) && g.humanFlag === 0) { s.phase2 = g.ticks; log('phase 2'); }
    if (!('space' in s) && g.spaceFlag === 1) { s.space = g.ticks; log('space'); }
    if (!('end' in s) && g.milestoneFlag >= 15) { s.end = g.ticks; log('end'); }
  }

  const MODULES = { cheats, projects, tournaments, investments, quantum, compute, pricing, wire, production, manual, earth, swarm, space };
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
