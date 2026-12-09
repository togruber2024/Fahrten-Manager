// ---------- Kleine Formel-Engine: rechnet die Formeln der Vorlage nach ----------
// So zeigt die App dieselben Ergebnisse und Texte wie Excel (Kosten, Raten, Elternbriefe, Hinweise).
const FX = (() => {
  class Err { constructor(e) { this.e = e; } toString() { return this.e; } }
  const ERR = { na: new Err('#NV'), val: new Err('#WERT!'), div: new Err('#DIV/0!'), ref: new Err('#BEZUG!'), num: new Err('#ZAHL!') };
  class Arr { constructor(rows, cols, data) { this.rows = rows; this.cols = cols; this.data = data; } at(i, j) { return this.data[(this.rows === 1 ? 0 : i) * this.cols + (this.cols === 1 ? 0 : j)]; } }

  // ---- Tokenizer ----
  const REF_RE = /^(?:(?:'((?:[^']|'')+)'|([A-Za-z_À-ɏ][\w.À-ɏ-]*))!)?(\$?)([A-Z]{1,3})(\$?)(\d+)/;
  function tokenize(src) {
    const out = []; let i = 0;
    while (i < src.length) {
      const ch = src[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === '"') { let j = i + 1, s = ''; for (;;) { if (j >= src.length) break; if (src[j] === '"') { if (src[j + 1] === '"') { s += '"'; j += 2; continue; } j++; break; } s += src[j++]; } out.push({ t: 'str', v: s, raw: src.slice(i, j) }); i = j; continue; }
      if (ch === '#') { const m = /^#(?:NULL!|DIV\/0!|VALUE!|REF!|NAME\?|NUM!|N\/A|GETTING_DATA)/.exec(src.slice(i)); if (m) { out.push({ t: 'err', v: m[0], raw: m[0] }); i += m[0].length; continue; } }
      const rest = src.slice(i);
      let m = REF_RE.exec(rest);
      if (m && !/[\w.(]/.test(rest[m[0].length] || '') ) {
        out.push({ t: 'ref', sheet: m[1] != null ? m[1].replace(/''/g, "'") : (m[2] || null), qs: m[1] != null, ca: !!m[3], c: m[4], ra: !!m[5], r: +m[6], raw: m[0] }); i += m[0].length; continue;
      }
      m = /^(?:_xlfn\.)?(?:_xlws\.)?[A-Za-z][A-Za-z0-9.]*(?=\s*\()/.exec(rest);
      if (m) { out.push({ t: 'fn', v: m[0].replace(/^_xlfn\./, '').replace(/^_xlws\./, '').toUpperCase(), raw: m[0] }); i += m[0].length; continue; }
      m = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(rest);
      if (m) { out.push({ t: 'num', v: parseFloat(m[0]), raw: m[0] }); i += m[0].length; continue; }
      m = /^(TRUE|FALSE)\b/i.exec(rest);
      if (m) { out.push({ t: 'bool', v: m[1].toUpperCase() === 'TRUE', raw: m[0] }); i += m[0].length; continue; }
      m = /^(<>|<=|>=|[-+*/^&=<>(),;:{}%!])/.exec(rest);
      if (m) { out.push({ t: 'op', v: m[0], raw: m[0] }); i += m[0].length; continue; }
      m = /^[A-Za-z_][\w.]*/.exec(rest);
      if (m) { out.push({ t: 'name', v: m[0], raw: m[0] }); i += m[0].length; continue; }
      throw new Error('Formel nicht lesbar bei: ' + rest.slice(0, 20));
    }
    return out;
  }

  // Gemeinsame Formeln: relative Bezüge verschieben
  function shift(src, dr, dc) {
    if (!dr && !dc) return src;
    return tokenize(src).map(t => {
      if (t.t !== 'ref') return t.t === 'str' ? t.raw : t.raw;
      const c = t.ca ? t.c : XLc(XLn(t.c) + dc), r = t.ra ? t.r : t.r + dr;
      const sh = t.sheet != null ? (t.qs ? `'${t.sheet.replace(/'/g, "''")}'!` : t.sheet + '!') : '';
      return sh + (t.ca ? '$' : '') + c + (t.ra ? '$' : '') + r;
    }).join('');
  }
  function XLn(c) { let n = 0; for (const ch of c) n = n * 26 + ch.charCodeAt(0) - 64; return n; }
  function XLc(n) { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - m - 1) / 26; } return s; }

  // ---- Parser ----
  function parse(src) {
    const tk = tokenize(src.replace(/^=/, '')); let p = 0;
    const peek = () => tk[p], next = () => tk[p++];
    const isOp = (v) => peek() && peek().t === 'op' && peek().v === v;
    function expect(v) { const t = next(); if (!t || t.v !== v) throw new Error('Erwartet ' + v); }
    function cmp() { let a = cat(); while (peek() && peek().t === 'op' && ['=', '<>', '<', '>', '<=', '>='].includes(peek().v)) { const op = next().v; a = { k: 'bin', op, a, b: cat() }; } return a; }
    function cat() { let a = add(); while (isOp('&')) { next(); a = { k: 'bin', op: '&', a, b: add() }; } return a; }
    function add() { let a = mul(); while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) { const op = next().v; a = { k: 'bin', op, a, b: mul() }; } return a; }
    function mul() { let a = pow(); while (peek() && peek().t === 'op' && (peek().v === '*' || peek().v === '/')) { const op = next().v; a = { k: 'bin', op, a, b: pow() }; } return a; }
    function pow() { let a = unary(); while (isOp('^')) { next(); a = { k: 'bin', op: '^', a, b: unary() }; } return a; }
    function unary() { if (isOp('-')) { next(); return { k: 'neg', a: unary() }; } if (isOp('+')) { next(); return unary(); } let a = prim(); while (isOp('%')) { next(); a = { k: 'bin', op: '/', a, b: { k: 'num', v: 100 } }; } return a; }
    function prim() {
      const t = next(); if (!t) throw new Error('Formel endet zu früh');
      if (t.t === 'num') return { k: 'num', v: t.v };
      if (t.t === 'str') return { k: 'str', v: t.v };
      if (t.t === 'bool') return { k: 'bool', v: t.v };
      if (t.t === 'err') return { k: 'err', v: t.v === '#REF!' ? ERR.ref : t.v === '#N/A' ? ERR.na : ERR.val };
      if (t.t === 'ref') {
        const n = { k: 'ref', sheet: t.sheet, c1: XLn(t.c), r1: t.r, c2: XLn(t.c), r2: t.r };
        if (isOp(':') && tk[p + 1] && tk[p + 1].t === 'ref') { next(); const u = next(); n.c2 = XLn(u.c); n.r2 = u.r; }
        return n;
      }
      if (t.t === 'fn') {
        expect('('); const args = [];
        if (isOp(')')) { next(); return { k: 'fn', name: t.v, args }; }
        for (;;) {
          if (isOp(',') || isOp(';')) { args.push({ k: 'missing' }); next(); continue; }
          if (isOp(')')) { args.push({ k: 'missing' }); next(); break; }
          args.push(cmp());
          if (isOp(',') || isOp(';')) { next(); if (isOp(')')) { args.push({ k: 'missing' }); next(); break; } continue; }
          expect(')'); break;
        }
        return { k: 'fn', name: t.v, args };
      }
      if (t.t === 'op' && t.v === '(') { const e = cmp(); expect(')'); return e; }
      if (t.t === 'op' && t.v === '{') {
        const rows = [[]];
        for (;;) { const q = next(); if (!q) break; if (q.v === '}') break; if (q.v === ',') continue; if (q.v === ';') { rows.push([]); continue; }
          if (q.t === 'op' && q.v === '-') { const n = next(); rows[rows.length - 1].push(-n.v); continue; }
          rows[rows.length - 1].push(q.v); }
        return { k: 'arr', v: new Arr(rows.length, rows[0].length, rows.flat()) };
      }
      throw new Error('Unerwartet: ' + t.raw);
    }
    const e = cmp(); if (p < tk.length) throw new Error('Rest in Formel: ' + tk.slice(p).map(t => t.raw).join(''));
    return e;
  }

  // ---- Hilfen für Werte ----
  const isEmpty = v => v == null;
  function num(v) {
    if (v instanceof Err) return v; if (v == null) return 0; if (typeof v === 'number') return v; if (typeof v === 'boolean') return v ? 1 : 0;
    if (v instanceof Arr) return num(v.at(0, 0));
    const s = String(v).trim(); if (s === '') return ERR.val; const n = Number(s.replace(',', '.')); return isNaN(n) ? ERR.val : n;
  }
  function str(v) {
    if (v instanceof Arr) return str(v.at(0, 0)); if (v == null) return ''; if (typeof v === 'boolean') return v ? 'WAHR' : 'FALSCH';
    if (typeof v === 'number') { const r = Math.round(v * 1e10) / 1e10; return String(r).replace('.', ','); } return String(v);
  }
  function bool(v) { if (v instanceof Arr) v = v.at(0, 0); if (v instanceof Err) return v; if (v == null) return false; if (typeof v === 'boolean') return v; if (typeof v === 'number') return v !== 0; const s = String(v).toUpperCase(); if (s === 'TRUE' || s === 'WAHR') return true; if (s === 'FALSE' || s === 'FALSCH') return false; return ERR.val; }
  function compare(a, b) { // Excel-Vergleich: Zahlen < Texte < Wahrheitswerte
    const ty = v => v == null ? 'e' : typeof v === 'number' ? 'n' : typeof v === 'boolean' ? 'b' : 's';
    let ta = ty(a), tb = ty(b);
    if (ta === 'e') { if (tb === 'e') return 0; a = tb === 's' ? '' : tb === 'b' ? false : 0; ta = tb; }
    if (tb === 'e') { b = ta === 's' ? '' : ta === 'b' ? false : 0; tb = ta; }
    if (ta !== tb) { const o = { n: 0, s: 1, b: 2 }; return o[ta] - o[tb]; }
    if (ta === 's') { const x = a.toLowerCase(), y = b.toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; }
    return a < b ? -1 : a > b ? 1 : 0;
  }
  function map2(a, b, f) {
    if (a instanceof Arr || b instanceof Arr) {
      const R = Math.max(a instanceof Arr ? a.rows : 1, b instanceof Arr ? b.rows : 1), C = Math.max(a instanceof Arr ? a.cols : 1, b instanceof Arr ? b.cols : 1), d = [];
      for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) d.push(f(a instanceof Arr ? a.at(i, j) : a, b instanceof Arr ? b.at(i, j) : b));
      return new Arr(R, C, d);
    }
    return f(a, b);
  }
  const flat = v => v instanceof Arr ? v.data : [v];
  const firstErr = (...vs) => vs.find(v => v instanceof Err);

  // ---- Datumsfunktionen (Excel-Seriennummern, 1900er System) ----
  const EP = Date.UTC(1899, 11, 30);
  const toD = n => new Date(EP + Math.floor(n) * 864e5);
  const fromYMD = (y, m, d) => (Date.UTC(y, m - 1, d) - EP) / 864e5;
  const WD = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  function fmtNum(n, dec, grp) {
    const neg = n < 0; let s = Math.abs(n).toFixed(dec); let [i, f] = s.split('.');
    if (grp) i = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg && +s !== 0 ? '-' : '') + i + (dec ? ',' + f : '');
  }
  function TEXT(v, fmt) {
    if (v instanceof Err) return v;
    if (v == null) v = 0;
    if (typeof v !== 'number') { const n = num(v); if (n instanceof Err) return str(v); v = n; }
    const f = String(fmt);
    if (/^[#0.,]+$/.test(f)) { const dec = (f.split(',')[1] || '').length; return fmtNum(v, dec, f.includes('.')); }
    const d = toD(v); let Y = d.getUTCFullYear(), M = d.getUTCMonth() + 1, D = d.getUTCDate();
    if (v >= 0 && v < 1) { Y = 1900; M = 1; D = 0; }
    return f.replace(/TTTT|TT|T|MMMM|MM|M|JJJJ|JJ|YYYY|YY|DD|D/g, t => {
      switch (t) {
        case 'TTTT': return WD[d.getUTCDay()]; case 'TT': case 'DD': return String(D).padStart(2, '0'); case 'T': case 'D': return String(D);
        case 'MMMM': return ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][M - 1];
        case 'MM': return String(M).padStart(2, '0'); case 'M': return String(M);
        case 'JJJJ': case 'YYYY': return String(Y); case 'JJ': case 'YY': return String(Y).slice(-2);
      } return t;
    });
  }
  function crit(c) { // COUNTIF-Kriterium in Testfunktion umwandeln
    if (typeof c === 'number' || typeof c === 'boolean') return v => compare(v, c) === 0 && v != null;
    const s = str(c); const m = /^(<>|<=|>=|<|>|=)?(.*)$/.exec(s); const op = m[1] || '=', rhs = m[2];
    const n = rhs !== '' && !isNaN(Number(rhs.replace(',', '.'))) ? Number(rhs.replace(',', '.')) : null;
    if (n != null) return v => { if (typeof v !== 'number') return op === '<>'; const r = compare(v, n); return op === '=' ? r === 0 : op === '<>' ? r !== 0 : op === '<' ? r < 0 : op === '>' ? r > 0 : op === '<=' ? r <= 0 : r >= 0; };
    if (/[*?]/.test(rhs) && (op === '=' || op === '<>')) { const re = new RegExp('^' + rhs.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[\\s\\S]*').replace(/\?/g, '.') + '$', 'i'); return v => (v != null && re.test(str(v))) === (op === '='); }
    if (op === '=') return v => rhs === '' ? (v == null || v === '') : (typeof v === 'string' && v.toLowerCase() === rhs.toLowerCase());
    if (op === '<>') return v => rhs === '' ? !(v == null || v === '') : !(typeof v === 'string' && v.toLowerCase() === rhs.toLowerCase());
    return v => { if (typeof v !== 'string') return false; const r = compare(v, rhs); return op === '<' ? r < 0 : op === '>' ? r > 0 : op === '<=' ? r <= 0 : r >= 0; };
  }
  const rnd = (x, d, mode) => { const f = Math.pow(10, d); const y = Math.abs(x) * f; const e = 1e-9; let r = mode === 'up' ? Math.ceil(y - e) : mode === 'down' ? Math.floor(y + e) : Math.floor(y + 0.5 + e); return Math.sign(x) * r / f; };

  // ---- Auswerten ----
  // ctx: { get(sheet, ref) -> {v, f} | undefined, sheet }
  function evaluate(node, ctx) {
    switch (node.k) {
      case 'num': case 'str': case 'bool': return node.v;
      case 'err': return node.v;
      case 'missing': return null;
      case 'arr': return node.v;
      case 'ref': {
        const sh = node.sheet || ctx.sheet;
        if (node.c1 === node.c2 && node.r1 === node.r2) return ctx.value(sh, XLc(node.c1) + node.r1);
        const R = node.r2 - node.r1 + 1, C = node.c2 - node.c1 + 1, d = [];
        for (let r = node.r1; r <= node.r2; r++) for (let c = node.c1; c <= node.c2; c++) d.push(ctx.value(sh, XLc(c) + r));
        return new Arr(R, C, d);
      }
      case 'neg': { const a = evaluate(node.a, ctx); return map2(a, 0, x => { const n = num(x); return n instanceof Err ? n : -n; }); }
      case 'bin': {
        const a = evaluate(node.a, ctx), b = evaluate(node.b, ctx), op = node.op;
        return map2(a, b, (x, y) => {
          if (x instanceof Err) return x; if (y instanceof Err) return y;
          if (op === '&') return str(x) + str(y);
          if (['=', '<>', '<', '>', '<=', '>='].includes(op)) { const r = compare(x, y); return op === '=' ? r === 0 : op === '<>' ? r !== 0 : op === '<' ? r < 0 : op === '>' ? r > 0 : op === '<=' ? r <= 0 : r >= 0; }
          const p = num(x), q = num(y); if (p instanceof Err) return p; if (q instanceof Err) return q;
          if (op === '+') return p + q; if (op === '-') return p - q; if (op === '*') return p * q; if (op === '/') return q === 0 ? ERR.div : p / q; if (op === '^') return Math.pow(p, q);
          return ERR.val;
        });
      }
      case 'fn': return call(node, ctx);
    }
    return ERR.val;
  }
  const scalar = v => v instanceof Arr ? v.at(0, 0) : v;
  function call(node, ctx) {
    const A = node.args, ev = i => evaluate(A[i], ctx), sv = i => scalar(ev(i));
    switch (node.name) {
      case 'IF': { const c = ev(0); if (c instanceof Arr) return map2(c, 0, x => { const b = bool(x); return b instanceof Err ? b : b ? (A.length > 1 ? sv(1) : true) : (A.length > 2 ? sv(2) : false); });
        const b = bool(c); if (b instanceof Err) return b; if (b) return A.length > 1 ? (A[1].k === 'missing' ? 0 : ev(1)) : true; return A.length > 2 ? (A[2].k === 'missing' ? 0 : ev(2)) : false; }
      case 'AND': case 'OR': { let res = node.name === 'AND'; for (let i = 0; i < A.length; i++) { for (const x of flat(ev(i))) { if (x == null) continue; const b = bool(x); if (b instanceof Err) return b; if (node.name === 'AND' && !b) res = false; if (node.name === 'OR' && b) res = true; } } return res; }
      case 'NOT': { const b = bool(sv(0)); return b instanceof Err ? b : !b; }
      case 'IFERROR': { const v = ev(0); if (v instanceof Arr) return map2(v, 0, x => x instanceof Err ? sv(1) : x); return v instanceof Err ? (A[1].k === 'missing' ? 0 : ev(1)) : v; }
      case 'SUM': { let s = 0; for (let i = 0; i < A.length; i++) { const v = ev(i); if (v instanceof Arr || (A[i].k === 'ref' && !(v instanceof Err))) { if (!(v instanceof Arr)) { if (typeof v === 'number') s += v; continue; } for (const x of v.data) { if (x instanceof Err) return x; if (typeof x === 'number') s += x; } } else { if (v instanceof Err) return v; const n = num(v); if (n instanceof Err) return n; s += n; } } return s; }
      case 'SUMPRODUCT': { const arrs = A.map((_, i) => ev(i)); const e = arrs.find(a => a instanceof Err); if (e) return e; const L = arrs[0] instanceof Arr ? arrs[0].data.length : 1; let s = 0; for (let k = 0; k < L; k++) { let p = 1; for (const a of arrs) { const x = a instanceof Arr ? a.data[k] : a; if (x instanceof Err) return x; p *= typeof x === 'number' ? x : typeof x === 'boolean' ? (A.length === 1 ? +x : 0) : 0; } s += p; } return s; }
      case 'COUNTA': { let n = 0; for (let i = 0; i < A.length; i++) for (const x of flat(ev(i))) if (x != null && !(x === '' && false)) n++; return n; }
      case 'COUNT': { let n = 0; for (let i = 0; i < A.length; i++) for (const x of flat(ev(i))) if (typeof x === 'number') n++; return n; }
      case 'COUNTIF': { const rng = flat(ev(0)), c = ev(1); if (c instanceof Arr) return map2(c, 0, cc => { const t = crit(cc); return rng.filter(t).length; }); const t = crit(scalar(c)); return rng.filter(t).length; }
      case 'COUNTIFS': { const pairs = []; for (let i = 0; i < A.length; i += 2) pairs.push([flat(ev(i)), crit(sv(i + 1))]); let n = 0; for (let k = 0; k < pairs[0][0].length; k++) if (pairs.every(([r, t]) => t(r[k]))) n++; return n; }
      case 'TEXT': return TEXT(sv(0), str(sv(1)));
      case 'DATE': { const y = num(sv(0)), m = num(sv(1)), d = num(sv(2)); const e = firstErr(y, m, d); if (e) return e; return fromYMD(y < 1900 ? y + 1900 : y, m, d); }
      case 'YEAR': case 'MONTH': { const v = sv(0); if (v instanceof Err) return v; const n = num(v); if (n instanceof Err) return n; const d = toD(n); return node.name === 'YEAR' ? d.getUTCFullYear() : d.getUTCMonth() + 1; }
      case 'DATEDIF': { const a = num(sv(0)), b = num(sv(1)), u = str(sv(2)).toUpperCase(); const e = firstErr(a, b); if (e) return e; if (a > b) return ERR.num;
        if (u === 'D') return Math.floor(b) - Math.floor(a);
        const x = toD(a), y = toD(b); let yrs = y.getUTCFullYear() - x.getUTCFullYear(); if (y.getUTCMonth() < x.getUTCMonth() || (y.getUTCMonth() === x.getUTCMonth() && y.getUTCDate() < x.getUTCDate())) yrs--;
        if (u === 'Y') return yrs; let mo = (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + y.getUTCMonth() - x.getUTCMonth(); if (y.getUTCDate() < x.getUTCDate()) mo--; return mo; }
      case 'WEEKDAY': { const n = num(sv(0)); if (n instanceof Err) return n; const t = A.length > 1 ? num(sv(1)) : 1; const wd = toD(n).getUTCDay(); return t === 2 ? (wd === 0 ? 7 : wd) : t === 3 ? (wd + 6) % 7 : wd + 1; }
      case 'TODAY': { const d = new Date(); return fromYMD(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
      case 'ROUND': case 'ROUNDUP': case 'ROUNDDOWN': { const x = num(sv(0)), d = num(sv(1)); const e = firstErr(x, d); if (e) return e; return rnd(x, d, node.name === 'ROUNDUP' ? 'up' : node.name === 'ROUNDDOWN' ? 'down' : 'half'); }
      case 'ABS': { const x = num(sv(0)); return x instanceof Err ? x : Math.abs(x); }
      case 'ISBLANK': return sv(0) == null;
      case 'XLOOKUP': { const key = sv(0), look = flat(ev(1)), ret = flat(ev(2)); if (key instanceof Err) return key; for (let k = 0; k < look.length; k++) if (look[k] != null && compare(look[k], key) === 0) return ret[k] == null ? 0 : ret[k]; return A.length > 3 ? sv(3) : ERR.na; }
      case 'FILTER': { const src = ev(0), cond = ev(1); const d = []; for (let k = 0; k < flat(src).length; k++) { const b = bool(flat(cond)[k]); if (b === true) d.push(flat(src)[k]); } if (!d.length) return A.length > 2 ? sv(2) : new Err('#KALK!'); return new Arr(d.length, 1, d); }
    }
    return new Err('#NAME?');
  }

  // Arbeitsmappe mit Eingabewerten rechnen. inputs: { Blatt: Map(Zelle -> Wert) }
  function sheetCtx(book, inputs, overrides) {
    const cache = new Map(), parsed = new Map(), busy = new Set();
    function raw(sheet, ref) {
      const inp = inputs && inputs[sheet]; if (inp && inp.has(ref)) { const v = inp.get(ref); return { v: v === '' ? null : (v && typeof v === 'object' && v.f ? undefined : v), f: v && typeof v === 'object' && v.f ? v.f : null }; }
      const c = book.cells[sheet] && book.cells[sheet].get(ref); if (!c) return null; return { v: c.v, f: c.f || null };
    }
    function value(sheet, ref) {
      const k = sheet + '!' + ref;
      if (overrides && overrides.has(k)) return overrides.get(k);
      if (cache.has(k)) return cache.get(k);
      const c = raw(sheet, ref); let v = null;
      if (c) {
        if (c.f) {
          if (busy.has(k)) return 0; busy.add(k);
          try { let ast = parsed.get(c.f); if (!ast) { ast = parse(c.f); parsed.set(c.f, ast); } v = evaluate(ast, { sheet, value }); } catch (e) { v = new Err('#FEHLER'); }
          busy.delete(k);
          if (v instanceof Arr) v = v.at(0, 0);
          if (v == null) v = 0;
        } else v = c.v == null || c.v === '' ? null : c.v;
      }
      cache.set(k, v); return v;
    }
    return { value, clear: () => cache.clear() };
  }

  return { tokenize, parse, evaluate, shift, sheetCtx, TEXT, Err, Arr, str, num };
})();
if (typeof module !== 'undefined') module.exports = FX;
