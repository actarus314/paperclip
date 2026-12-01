// Page factice minimale : juste ce que le jeu utilise (getElementById, createElement,
// createTextNode, appendChild/removeChild/insertBefore, style, innerHTML, value, disabled,
// setAttribute, onclick). Rien n'est rendu : seules les valeurs sont gardées.
'use strict';

function creerDocument(html, evalJeu, globale) {
  const parId = new Map();
  // accès nommé du navigateur : un élément à identifiant est lisible comme variable globale,
  // tant qu'aucune variable du jeu ne porte ce nom
  const nommer = id => { if (globale && !(id in globale)) Object.defineProperty(globale, id, { get: () => parId.get(id), set(v) { Object.defineProperty(globale, id, { value: v, writable: true, configurable: true, enumerable: true }); }, configurable: true }); };

  class Noeud {
    constructor(tag) {
      this.tagName = (tag || '').toUpperCase(); this.childNodes = []; this.parentNode = null;
      this.style = {}; this.attrs = {}; this._id = ''; this._html = ''; this.value = '';
      this.disabled = false; this.onclick = null; this.ecouteurs = {}; this.checked = false;
      this.selectedIndex = 0; this.className = '';
    }
    get id() { return this._id; }
    set id(v) { if (this._id && parId.get(this._id) === this) parId.delete(this._id); this._id = String(v); if (v) { parId.set(this._id, this); nommer(this._id); } }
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
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = v; else if (k === 'class') this.className = String(v); else if (k === 'value') this.value = String(v); }
    getAttribute(k) { return k === 'id' ? this._id : (this.attrs[k] ?? null); }
    appendChild(c) { if (c.parentNode) c.parentNode.removeChild(c); this.childNodes.push(c); c.parentNode = this; return c; }
    insertBefore(c, ref) { if (c.parentNode) c.parentNode.removeChild(c); const i = ref ? this.childNodes.indexOf(ref) : -1;
      if (i < 0) this.childNodes.push(c); else this.childNodes.splice(i, 0, c); c.parentNode = this; return c; }
    removeChild(c) { const i = this.childNodes.indexOf(c); if (i >= 0) this.childNodes.splice(i, 1); c.parentNode = null; return c; }
    remove() { if (this.parentNode) this.parentNode.removeChild(this); }
    addEventListener(t, f) { (this.ecouteurs[t] = this.ecouteurs[t] || []).push(f); }
    removeEventListener() {}
    getContext() { return new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({})), set: (o, k, v) => ((o[k] = v), true) }); }
    checkVisibility() { let n = this; while (n) { if (n.style.display === 'none' || n.style.visibility === 'hidden') return false; n = n.parentNode; } return true; }
    // clic comme un navigateur : rien si désactivé
    click() {
      if (this.disabled) return false;
      if (typeof this.onclick === 'function') this.onclick();
      else if (this.attrs.onclick) evalJeu(this.attrs.onclick);
      (this.ecouteurs.click || []).forEach(f => f());
      return true;
    }
  }

  const document = {
    getElementById: id => parId.get(String(id)) || null,
    createElement: tag => new Noeud(tag),
    createTextNode: t => { const n = new Noeud('#text'); n._html = String(t); return n; },
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, body: new Noeud('body'), title: 'Universal Paperclips',
  };

  // Éléments de la page : tous les tags qui portent un id, avec leurs attributs utiles,
  // et les <option> des <select> (valeur par défaut = option « selected » sinon la première).
  const reTag = /<(\w+)([^>]*?)\bid\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>"']+))([^>]*)>/gi;
  const attr = (s, k) => { const m = s.match(new RegExp('\\b' + k + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>"\']+))', 'i')); return m ? (m[1] ?? m[2] ?? m[3]) : null; };
  let m;
  while ((m = reTag.exec(html))) {
    const [, tag, a1, i1, i2, i3, a2] = m; const id = i1 ?? i2 ?? i3; const a = a1 + ' ' + a2;
    const n = new Noeud(tag); n.id = id;
    for (const k of ['onclick', 'value', 'class', 'type', 'min', 'max', 'step']) { const v = attr(a, k); if (v !== null) n.setAttribute(k, v); }
    const st = attr(a, 'style'); if (st) st.split(';').forEach(d => { const [k, v] = d.split(':'); if (k && v) n.style[k.trim().replace(/-(\w)/g, (x, c) => c.toUpperCase())] = v.trim(); });
    if (/\bdisabled\b/i.test(a)) n.disabled = true;
    if (tag.toLowerCase() === 'select') {
      const fin = html.indexOf('</select>', m.index);
      const bloc = html.slice(m.index, fin);
      const opts = [...bloc.matchAll(/<option([^>]*)>([^<]*)/gi)];
      opts.forEach((o, i) => { const op = new Noeud('option'); op.value = attr(o[1], 'value') ?? o[2].trim(); n.appendChild(op);
        if (/\bselected\b/i.test(o[1])) n.selectedIndex = i; });
      if (opts.length) n.value = n.options[n.selectedIndex].value;
    }
  }
  return document;
}

module.exports = { creerDocument };
