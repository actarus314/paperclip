// Minimal fake page: only what the game uses (getElementById, createElement,
// createTextNode, appendChild/removeChild/insertBefore, style, innerHTML, value, disabled,
// setAttribute, onclick). Nothing is rendered: only values are kept.
'use strict';

function createDocument(html, evalGame, globalObject) {
  const byId = new Map();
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

  class Node {
    constructor(tag) {
      this.tagName = (tag || '').toUpperCase(); this.childNodes = []; this.parentNode = null;
      this.style = {}; this.attrs = {}; this._id = ''; this._html = ''; this.value = '';
      this.disabled = false; this.onclick = null; this.listeners = {}; this.checked = false;
      this.selectedIndex = 0; this.className = '';
    }
    get id() { return this._id; }
    set id(v) {
      if (this._id && byId.get(this._id) === this) byId.delete(this._id);
      this._id = String(v);
      if (v) { byId.set(this._id, this); expose(this._id); }
    }
    get innerHTML() { return this._html; }
    set innerHTML(v) { this._html = String(v); for (const c of this.childNodes) c.parentNode = null; this.childNodes = []; }
    get textContent() { return this._html; }
    set textContent(v) { this.innerHTML = v; }
    get innerText() { return this._html; }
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

  const document = {
    getElementById: id => byId.get(String(id)) || null,
    createElement: tag => new Node(tag),
    createTextNode: t => { const n = new Node('#text'); n._html = String(t); return n; },
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, body: new Node('body'), title: 'Universal Paperclips',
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
    const n = new Node(tag); n.id = id;
    for (const k of ['onclick', 'value', 'class', 'type', 'min', 'max', 'step']) { const v = attr(a, k); if (v !== null) n.setAttribute(k, v); }
    const st = attr(a, 'style');
    if (st) st.split(';').forEach(d => { const [k, v] = d.split(':'); if (k && v) n.style[k.trim().replace(/-(\w)/g, (x, c) => c.toUpperCase())] = v.trim(); });
    if (/\bdisabled\b/i.test(a)) n.disabled = true;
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
