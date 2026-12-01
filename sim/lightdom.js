// Minimal fake page: only what the game uses (getElementById, createElement,
// createTextNode, appendChild/removeChild/insertBefore, style, innerHTML, value, disabled,
// setAttribute, onclick). Nothing is rendered: only values are kept.
'use strict';

function createDocument(html, evalGame, globalObject) {
  const byId = new Map();
  const allNodes = [];
  // Browser named access: an element with an id can be read as a global variable,
  // as long as no game variable has that name.
  const expose = id => {
    if (globalObject && !(id in globalObject)) {
      Object.defineProperty(globalObject, id, {
        get: () => byId.get(id),
        set(v) { Object.defineProperty(globalObject, id, { value: v, writable: true, configurable: true, enumerable: true }); },
        configurable: true,
      });
    }
  };

  const ENTITIES = { nbsp: '\u00a0', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  const decode = t => t.replace(/&(#\d+|#x[0-9a-f]+|\w+);?/gi, (x, e) => e[0] === '#'
    ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : (ENTITIES[e.toLowerCase()] ?? x));

  class Node {
    constructor(tag) {
      this.tagName = (tag || '').toUpperCase(); this.childNodes = []; this.parentNode = null;
      this.style = {}; this.attrs = {}; this._id = ''; this._html = ''; this._value = '';
      this.disabled = false; this.onclick = null; this.listeners = {}; this.checked = false;
      this.selectedIndex = 0; this.className = ''; this._page = false;
      allNodes.push(this);
    }
    // A node is in the page if it was parsed from index2.html or hangs from such a node.
    get isConnected() { let n = this; while (n) { if (n._page) return true; n = n.parentNode; } return false; }
    // <select>: value follows the selected option, as in a browser
    get value() { if (this.tagName === 'SELECT') { const o = this.options[this.selectedIndex]; return o ? o.value : ''; } return this._value; }
    set value(v) {
      if (this.tagName === 'SELECT') { const i = this.options.findIndex(o => o.value === String(v)); if (i >= 0) this.selectedIndex = i; return; }
      this._value = String(v);
    }
    get id() { return this._id; }
    set id(v) {
      if (this._id && byId.get(this._id) === this) byId.delete(this._id);
      this._id = String(v);
      if (v) { byId.set(this._id, this); expose(this._id); }
    }
    get innerHTML() { return this._html; }
    set innerHTML(v) { this._html = String(v); for (const c of this.childNodes) c.parentNode = null; this.childNodes = []; }
    get textContent() { return decode(this._html.replace(/<[^>]*>/g, '')) + this.childNodes.map(c => c.textContent).join(''); }
    set textContent(v) { this.innerHTML = v; }
    get innerText() { return this.textContent; }
    set innerText(v) { this.innerHTML = v; }
    get firstChild() { return this.childNodes[0] || null; }
    get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; }
    get children() { return this.childNodes; }
    get options() { return this.childNodes.filter(c => c.tagName === 'OPTION'); }
    get classList() { const n = this; return { add(c) { n.className += ' ' + c; }, remove() {}, contains: c => n.className.split(/\s+/).includes(c) }; }
    setAttribute(k, v) {
      this.attrs[k] = String(v);
      if (k === 'id') this.id = v; else if (k === 'class') this.className = String(v); else if (k === 'value') this.value = String(v);
    }
    getAttribute(k) { return k === 'id' ? this._id : (this.attrs[k] ?? null); }
    appendChild(c) { if (c.parentNode) c.parentNode.removeChild(c); this.childNodes.push(c); c.parentNode = this; return c; }
    insertBefore(c, ref) {
      if (c.parentNode) c.parentNode.removeChild(c);
      const i = ref ? this.childNodes.indexOf(ref) : -1;
      if (i < 0) this.childNodes.push(c); else this.childNodes.splice(i, 0, c);
      c.parentNode = this; return c;
    }
    removeChild(c) { const i = this.childNodes.indexOf(c); if (i >= 0) this.childNodes.splice(i, 1); c.parentNode = null; return c; }
    querySelectorAll(sel) { const out = []; const walk = n => { for (const c of n.childNodes) { if (matches(c, sel)) out.push(c); walk(c); } }; walk(this); return out; }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    remove() { if (this.parentNode) this.parentNode.removeChild(this); }
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
    removeEventListener() {}
    getContext() { return new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({})), set: (o, k, v) => ((o[k] = v), true) }); }
    checkVisibility() {
      let n = this;
      while (n) { if (n.style.display === 'none' || n.style.visibility === 'hidden') return false; n = n.parentNode; }
      return true;
    }
    // Clicks like a browser: nothing happens on a disabled element.
    click() {
      if (this.disabled) return false;
      if (typeof this.onclick === 'function') this.onclick();
      else if (this.attrs.onclick) evalGame(this.attrs.onclick);
      (this.listeners.click || []).forEach(f => f());
      return true;
    }
  }

  // Simple selectors only: tag, #id, .class, with an optional :enabled / :disabled
  function matches(n, sel) {
    const m = /^([a-zA-Z]*)(?:#([\w-]+))?((?:\.[\w-]+)*)(:enabled|:disabled)?$/.exec(sel.trim());
    if (!m) throw new Error('lightdom: unsupported selector ' + sel);
    const [, tag, id, cls, pseudo] = m;
    if (tag && n.tagName !== tag.toUpperCase()) return false;
    if (id && n._id !== id) return false;
    if (cls) { const have = n.className.split(/\s+/); if (!cls.split('.').filter(Boolean).every(c => have.includes(c))) return false; }
    if (pseudo === ':enabled' && n.disabled) return false;
    if (pseudo === ':disabled' && !n.disabled) return false;
    return true;
  }

  const document = {
    getElementById: id => { const n = byId.get(String(id)); return n && n.isConnected ? n : null; },
    createElement: tag => new Node(tag),
    createTextNode: t => { const n = new Node('#text'); n._html = String(t); return n; },
    querySelectorAll: sel => allNodes.filter(n => n.tagName !== '#TEXT' && n.isConnected && matches(n, sel)),
    querySelector: sel => document.querySelectorAll(sel)[0] || null,
    addEventListener() {}, body: Object.assign(new Node('body'), { _page: true }), title: 'Universal Paperclips',
  };

  // Page elements: every tag with an id (quoted or not, as in index2.html), with its useful
  // attributes, and the <option>s of each <select> (default value: the "selected" option, else the first).
  const reTag = /<(\w+)([^>]*?)\bid\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>"']+))([^>]*)>/gi;
  const attr = (s, k) => {
    const m = s.match(new RegExp('\\b' + k + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>"\']+))', 'i'));
    return m ? (m[1] ?? m[2] ?? m[3]) : null;
  };
  let m;
  while ((m = reTag.exec(html))) {
    const [, tag, a1, i1, i2, i3, a2] = m; const id = i1 ?? i2 ?? i3; const a = a1 + ' ' + a2;
    const n = new Node(tag); n._page = true;
    if (byId.has(id)) n._id = id; else n.id = id; // duplicate id: getElementById returns the first one, as in a browser
    for (const k of ['onclick', 'value', 'class', 'type', 'min', 'max', 'step']) { const v = attr(a, k); if (v !== null) n.setAttribute(k, v); }
    const st = attr(a, 'style');
    if (st) st.split(';').forEach(d => { const [k, v] = d.split(':'); if (k && v) n.style[k.trim().replace(/-(\w)/g, (x, c) => c.toUpperCase())] = v.trim(); });
    if (/\bdisabled\b/i.test(a)) n.disabled = true;
    const lead = /^([^<]*)/.exec(html.slice(reTag.lastIndex)); // initial text, up to the next tag
    if (lead && lead[1].trim() && tag.toLowerCase() !== 'select') n._html = lead[1].trim();
    if (tag.toLowerCase() === 'select') {
      const end = html.indexOf('</select>', m.index);
      const block = html.slice(m.index, end);
      const opts = [...block.matchAll(/<option([^>]*)>([^<]*)/gi)];
      opts.forEach((o, i) => {
        const op = new Node('option'); op.value = attr(o[1], 'value') ?? o[2].trim(); n.appendChild(op);
        if (/\bselected\b/i.test(o[1])) n.selectedIndex = i;
      });
      if (opts.length) n.value = n.options[n.selectedIndex].value;
    }
  }
  return document;
}

module.exports = { createDocument };
