// ---------- XLSX: Vorlage lesen und Eingabezellen gezielt beschreiben ----------
// Alles außer den beschriebenen Zellen bleibt unverändert (Formeln, Blattschutz, Formate, Dropdowns, Druckbereiche).
const XL = (() => {
  const decode = s => s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (m, e) =>
    e === 'amp' ? '&' : e === 'lt' ? '<' : e === 'gt' ? '>' : e === 'quot' ? '"' : e === 'apos' ? "'" :
    e[1] === 'x' ? String.fromCodePoint(parseInt(e.slice(2), 16)) : String.fromCodePoint(parseInt(e.slice(1), 10)));
  const encode = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const attr = (tag, name) => { const m = new RegExp('\\s' + name + '="([^"]*)"').exec(tag); return m ? decode(m[1]) : null; };

  function colNum(c) { let n = 0; for (const ch of c) n = n * 26 + ch.charCodeAt(0) - 64; return n; }
  function colName(n) { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - m - 1) / 26; } return s; }
  function splitRef(ref) { const m = /^([A-Z]+)(\d+)$/.exec(ref); return m ? { c: colNum(m[1]), r: +m[2] } : null; }
  const refOf = (c, r) => colName(c) + r;

  // Datum (JJJJ-MM-TT) <-> Excel-Seriennummer
  const EPOCH = Date.UTC(1899, 11, 30);
  function dateToSerial(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); if (!m) return null; return (Date.UTC(+m[1], +m[2] - 1, +m[3]) - EPOCH) / 864e5; }
  function serialToDate(n) { if (typeof n !== 'number' || !isFinite(n)) return ''; const d = new Date(EPOCH + Math.round(n) * 864e5); return d.toISOString().slice(0, 10); }
  function timeToSerial(t) { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? (+m[1] * 60 + +m[2]) / 1440 : null; }
  function serialToTime(n) { if (typeof n !== 'number') return ''; const mins = Math.round((n % 1) * 1440); return String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0'); }

  async function load(buf) {
    const zip = await JSZip.loadAsync(buf);
    const wbXml = await zip.file('xl/workbook.xml').async('string');
    const rels = await zip.file('xl/_rels/workbook.xml.rels').async('string');
    const relMap = {};
    for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) { const id = attr(m[0], 'Id'), t = attr(m[0], 'Target'); if (id) relMap[id] = t; }
    const sheets = [];
    for (const m of wbXml.matchAll(/<sheet\b[^>]*>/g)) {
      const name = attr(m[0], 'name'), rid = attr(m[0], 'r:id');
      let t = relMap[rid] || ''; t = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '');
      sheets.push({ name, path: t, hidden: attr(m[0], 'state') === 'hidden' });
    }
    let sst = [];
    const sstFile = zip.file('xl/sharedStrings.xml');
    if (sstFile) {
      const x = await sstFile.async('string');
      sst = [...x.matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => [...m[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(t => decode(t[1])).join(''));
    }
    const book = { buf, sheets, byName: {}, sst, cells: {}, xml: {} };
    for (const s of sheets) {
      book.byName[s.name] = s;
      const x = await zip.file(s.path).async('string');
      book.xml[s.name] = x;
      book.cells[s.name] = parseCells(x, sst);
    }
    return book;
  }

  // Zellen eines Blatts einlesen: Wert, Typ, Formel (gemeinsame Formeln werden übersetzt)
  function parseCells(x, sst) {
    const cells = new Map(), shared = {};
    const sd = /<sheetData>([\s\S]*)<\/sheetData>/.exec(x);
    if (!sd) return cells;
    const pend = [];
    for (const m of sd[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const a = m[1], body = m[2] || '', ref = attr(a, 'r'), t = attr(a, 't');
      const cell = { s: attr(a, 's') };
      const fm = /<f\b([^>]*?)(?:\/>|>([\s\S]*?)<\/f>)/.exec(body);
      if (fm) {
        const ft = attr(fm[1], 't'), si = attr(fm[1], 'si');
        if (ft === 'shared' && si != null) {
          if (fm[2] != null && fm[2] !== '') { shared[si] = { ref, f: decode(fm[2]) }; cell.f = decode(fm[2]); }
          else pend.push([cell, ref, si]);
        } else if (fm[2] != null) cell.f = decode(fm[2]);
        if (ft === 'array') { cell.array = true; cell.aref = attr(fm[1], 'ref'); }
      }
      const vm = /<v>([\s\S]*?)<\/v>/.exec(body);
      if (t === 's' && vm) cell.v = sst[+vm[1]];
      else if (t === 'inlineStr') cell.v = [...body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(q => decode(q[1])).join('');
      else if ((t === 'str' || t === 'e') && vm) cell.v = decode(vm[1]);
      else if (t === 'b' && vm) cell.v = vm[1] === '1';
      else if (vm) cell.v = +vm[1];
      cells.set(ref, cell);
    }
    for (const [cell, ref, si] of pend) {
      const m = shared[si]; if (!m) continue;
      const a = splitRef(m.ref), b = splitRef(ref);
      cell.f = FX.shift(m.f, b.r - a.r, b.c - a.c);
    }
    return cells;
  }

  // ---------- Schreiben ----------
  function cellXml(ref, s, val) {
    const sa = s != null ? ` s="${s}"` : '';
    if (val == null || val === '') return `<c r="${ref}"${sa}/>`;
    if (typeof val === 'object' && val.f) return `<c r="${ref}"${sa}><f>${encode(val.f)}</f></c>`;
    if (typeof val === 'number') return isFinite(val) ? `<c r="${ref}"${sa}><v>${+val.toPrecision(15)}</v></c>` : `<c r="${ref}"${sa}/>`;
    if (typeof val === 'boolean') return `<c r="${ref}"${sa} t="b"><v>${val ? 1 : 0}</v></c>`;
    return `<c r="${ref}"${sa} t="inlineStr"><is><t xml:space="preserve">${encode(String(val).replace(/\r\n?/g, '\n'))}</t></is></c>`;
  }

  function patchSheet(x, edits) {
    const sdm = /<sheetData\s*\/>|<sheetData>([\s\S]*)<\/sheetData>/.exec(x);
    if (!sdm) throw new Error('sheetData fehlt');
    const body = sdm[1] || '';
    const rows = [], idx = new Map();
    for (const m of body.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const r = +attr(m[1], 'r'); idx.set(r, rows.length); rows.push({ r, a: m[1], inner: m[2] || '', raw: m[0], dirty: false });
    }
    // Spaltenformate für neu anzulegende Zellen
    const colStyle = [];
    for (const m of x.matchAll(/<col\b[^>]*>/g)) { const mn = +attr(m[0], 'min'), mx = +attr(m[0], 'max'), st = attr(m[0], 'style'); if (st != null) for (let c = mn; c <= mx && c < 400; c++) colStyle[c] = st; }
    const byRow = new Map();
    for (const [ref, val] of edits) { const p = splitRef(ref); if (!p) continue; if (!byRow.has(p.r)) byRow.set(p.r, []); byRow.get(p.r).push([p.c, ref, val]); }
    for (const [r, list] of byRow) {
      let row = rows[idx.get(r)];
      if (!row) { row = { r, a: ` r="${r}"`, inner: '', dirty: true }; idx.set(r, -1); rows.push(row); }
      const cells = [...row.inner.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map(m => ({ c: splitRef(attr(m[1], 'r')).c, s: attr(m[1], 's'), xml: m[0] }));
      for (const [c, ref, val] of list) {
        const i = cells.findIndex(q => q.c === c);
        const s = i >= 0 ? cells[i].s : (colStyle[c] != null ? colStyle[c] : (attr(row.a, 's') != null && attr(row.a, 'customFormat') === '1' ? attr(row.a, 's') : null));
        const nx = cellXml(ref, s, val);
        if (i >= 0) cells[i].xml = nx;
        else { let j = cells.findIndex(q => q.c > c); if (j < 0) j = cells.length; cells.splice(j, 0, { c, s, xml: nx }); }
      }
      row.inner = cells.map(q => q.xml).join('');
      row.a = row.a.replace(/\sspans="[^"]*"/, '');
      row.dirty = true;
    }
    rows.sort((p, q) => p.r - q.r);
    const nb = rows.map(q => q.dirty ? (q.inner ? `<row${q.a}>${q.inner}</row>` : `<row${q.a}/>`) : q.raw).join('');
    return x.slice(0, sdm.index) + `<sheetData>${nb}</sheetData>` + x.slice(sdm.index + sdm[0].length);
  }

  // edits: { Blattname: Map(Zelle -> Wert) }
  async function write(book, edits) {
    const zip = await JSZip.loadAsync(book.buf, { createFolders: false });
    for (const [name, map] of Object.entries(edits)) {
      const s = book.byName[name]; if (!s || !map.size) continue;
      zip.file(s.path, patchSheet(book.xml[name], map), { createFolders: false });
    }
    // Excel soll beim Öffnen alles neu berechnen; die Berechnungskette baut Excel selbst wieder auf.
    let wb = await zip.file('xl/workbook.xml').async('string');
    if (/<calcPr\b/.test(wb)) wb = wb.replace(/<calcPr\b([^>]*?)\s*\/>/, (m, a) => `<calcPr${a.replace(/\sfullCalcOnLoad="[^"]*"/, '')} fullCalcOnLoad="1"/>`);
    else wb = wb.replace('</workbook>', '<calcPr fullCalcOnLoad="1"/></workbook>');
    zip.file('xl/workbook.xml', wb, { createFolders: false });
    if (zip.file('xl/calcChain.xml')) {
      zip.remove('xl/calcChain.xml');
      const r = await zip.file('xl/_rels/workbook.xml.rels').async('string');
      zip.file('xl/_rels/workbook.xml.rels', r.replace(/<Relationship\b[^>]*Target="[^"]*calcChain\.xml"[^>]*\/>/, ''), { createFolders: false });
      const ct = await zip.file('[Content_Types].xml').async('string');
      zip.file('[Content_Types].xml', ct.replace(/<Override\b[^>]*PartName="\/xl\/calcChain\.xml"[^>]*\/>/, ''), { createFolders: false });
    }
    return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 }, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  return { load, write, patchSheet, parseCells, colNum, colName, splitRef, refOf, dateToSerial, serialToDate, timeToSerial, serialToTime, decode, encode };
})();
if (typeof module !== 'undefined') module.exports = XL;
