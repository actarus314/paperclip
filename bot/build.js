// Builds the userscript (bot/paperclip.user.js) from bot/core.js: one source for the simulator and
// the browser. Usage: node bot/build.js [--check]   (--check: exit 1 if the built file is out of date)
'use strict';
const fs = require('fs');
const path = require('path');

const core = fs.readFileSync(path.join(__dirname, 'core.js'), 'utf8');
const version = JSON.parse(fs.readFileSync(path.join(__dirname, 'version.json'), 'utf8')).version;
const header = `// ==UserScript==
// @name         paperclip — Universal Paperclips bot
// @namespace    https://github.com/actarus314/paperclip
// @version      ${version}
// @description  Plays Universal Paperclips from the game's own formulas. Alt+P starts or stops it.
// @match        https://www.decisionproblem.com/paperclips/index2.html
// @match        http://www.decisionproblem.com/paperclips/index2.html
// @grant        none
// @run-at       document-idle
// @license      MIT
// @downloadURL  https://raw.githubusercontent.com/actarus314/paperclip/main/bot/paperclip.user.js
// @updateURL    https://raw.githubusercontent.com/actarus314/paperclip/main/bot/paperclip.user.js
// ==/UserScript==
// Built by bot/build.js from bot/core.js — edit core.js, not this file.
`;
// The bot starts stopped in the browser; Alt+P toggles it. Parameters can be set before starting with
// window.__paperclipParams = { ... } in the console.
const starter = `
(function () {
  'use strict';
  const BOT = ${JSON.stringify(core)};
  let running = false;
  function toggle() {
    if (running && window.__paperclip) { window.__paperclip.stop(); running = false; console.log('[paperclip] stopped'); return; }
    if (window.__paperclip) window.__paperclip.running = false;
    (0, eval)(BOT); running = true; console.log('[paperclip] started', window.__paperclip.params);
  }
  window.addEventListener('keydown', e => { if (e.altKey && (e.key === 'p' || e.key === 'π' || e.code === 'KeyP')) { e.preventDefault(); toggle(); } });
  window.__paperclipToggle = toggle;
  console.log('[paperclip] ready: Alt+P starts the bot');
})();
`;
const out = header + starter;
const file = path.join(__dirname, 'paperclip.user.js');
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (cur !== out) { console.error('bot/paperclip.user.js is out of date: run node bot/build.js'); process.exit(1); }
  console.log('bot/paperclip.user.js up to date');
} else {
  fs.writeFileSync(file, out);
  console.log(`built bot/paperclip.user.js ${version} (${out.length} bytes)`);
}
