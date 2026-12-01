// CI smoke test of the bot: the built userscript plays 30 game minutes in the simulator without
// error and makes progress. Usage: node smoke.js
'use strict';
const fs = require('fs');
const path = require('path');
const { createGame } = require('./sim');
const g = createGame({ seed: 3 });
g.eval(fs.readFileSync(path.join(__dirname, '..', 'bot', 'paperclip.user.js'), 'utf8'));
g.w.__paperclipToggle();
g.advance(30 * 60 * 1000);
const st = g.w.__paperclip.stats();
const errs = [...g.errors, ...st.log.filter(l => /error in/.test(l))];
console.log(JSON.stringify({ clips: Math.round(g.w.clips), trust: g.w.trust, actions: st.actions, errors: errs.slice(0, 5) }));
if (errs.length || g.w.clips < 100000 || g.w.trust < 10) process.exit(1);
