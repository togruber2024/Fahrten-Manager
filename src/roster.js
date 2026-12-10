// ---------- Schülerlisten importieren (wie im Classroom-Manager) ----------
// Klassenlisten der Schule als PDF: Kopfzeile „5a; Lehrkräfte“, Zeilen „Nachname, Vorname (m/w/d)“, Fußzeile „weiblich: 14 / männlich: 16 / divers: 0“.
// Kurslisten (Indiware, Oberstufe): „Kursliste EK1e28 - Erdkunde Kurs 1 (erh. Niveau)“, Zeilen „1 Nachname, Vorname P3“.
// Alles läuft auf dem Gerät; der PDF-Leser (pdf.js) wird erst bei Bedarf geladen.
const ROSTER = (() => {
  let loading = null;
  const loadScript = name => new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/' + name + '.js'; s.onload = res; s.onerror = () => rej(new Error('Der PDF-Leser konnte nicht geladen werden. Bitte die Internetverbindung prüfen oder die App neu laden.')); document.head.append(s); });
  async function library() {
    if (window.pdfjsLib && window.pdfjsLib.getDocument && window.pdfjsWorker && window.pdfjsWorker.WorkerMessageHandler) return window.pdfjsLib;
    loading = loading || (async () => { if (!(window.pdfjsWorker && window.pdfjsWorker.WorkerMessageHandler)) await loadScript('pdfjs-worker'); if (!(window.pdfjsLib && window.pdfjsLib.getDocument)) await loadScript('pdfjs'); })();
    try { await loading; } catch (e) { loading = null; throw e; }
    return window.pdfjsLib;
  }
  async function pageLines(page) {
    const content = await page.getTextContent(), rows = [];
    for (const item of content.items) { const text = String(item.str || ''); if (!text.trim()) continue; const x = item.transform[4], y = item.transform[5]; let row = rows.find(r => Math.abs(r.y - y) < 2.5); if (!row) { row = { y, parts: [] }; rows.push(row); } row.parts.push({ x, text }); }
    rows.sort((a, b) => b.y - a.y);
    const lines = rows.map(r => r.parts.sort((a, b) => a.x - b.x).map(p => p.text).join(' ').replace(/\s+/g, ' ').trim().normalize('NFC'));
    return lines.reduce((all, line) => { if (/^\(\s*[mwd]\s*\)$/i.test(line) && all.length) all[all.length - 1] += ' ' + line; else all.push(line); return all; }, []);
  }
  function parseCourse(lines) {
    const head = lines.find(l => /^Kursliste\s+\S+\s*-\s*/.test(l)), m = head.match(/^Kursliste\s+(\S+)\s*-\s*(.+)$/);
    const students = [], numbers = [];
    for (const line of lines) { const r = line.match(/^(\d{1,3})\s+(.+?,\s*.+?)(?:\s+P[1-5])?$/); if (r) { numbers.push(+r[1]); students.push({ name: r[2].replace(/\s*,\s*/, ', ').trim(), gender: '' }); } }
    return { kind: 'course', label: m[1], description: m[2].trim(), students, numbers, foot: null };
  }
  function parsePage(lines) {
    if (lines.some(l => /^Kursliste\s+\S+\s*-\s*/.test(l))) return parseCourse(lines);
    const head = lines.find(l => /^[0-9]{1,2}\s*[a-z]{0,3}\s*;/i.test(l) || /^(Q[12]|EF|E[12]|J[12]|1[1-3]\s*[a-z]?)\s*;/i.test(l));
    const students = [];
    for (const line of lines) { const m = line.match(/^(.+?,\s*.+?)\s*\(\s*([mwd])\s*\)$/i); if (m) students.push({ name: m[1].replace(/\s*,\s*/, ', ').trim(), gender: m[2].toLowerCase() }); }
    const foot = lines.map(l => l.match(/weiblich:\s*(\d+)\s*\/\s*männlich:\s*(\d+)(?:\s*\/\s*divers:\s*(\d+))?/i)).find(Boolean);
    return { kind: 'class', label: head ? head.split(';')[0].trim() : '', students, foot: foot ? { w: +foot[1], m: +foot[2], d: +(foot[3] || 0) } : null };
  }
  async function readPdf(file) {
    if (file.size > 30 * 1024 * 1024) throw new Error('Bitte ein PDF bis 30 MB auswählen.');
    const pdfjs = await library(), data = new Uint8Array(await file.arrayBuffer());
    let doc; try { doc = await pdfjs.getDocument({ data, isEvalSupported: false, disableFontFace: true, useSystemFonts: false, verbosity: 0 }).promise; } catch (e) { throw new Error(/password/i.test((e && (e.name || e.message)) || '') ? 'Das PDF ist mit einem Passwort geschützt.' : 'Das PDF konnte nicht gelesen werden.'); }
    const classes = [];
    try { for (let n = 1; n <= doc.numPages; n++) { const page = parsePage(await pageLines(await doc.getPage(n))); if (!page.students.length && !page.label) continue; const last = classes[classes.length - 1];
      if (!page.label && last) { last.students.push(...page.students); if (page.numbers) last.numbers = [...(last.numbers || []), ...page.numbers]; if (page.foot) last.foot = page.foot; continue; }
      classes.push({ ...page, label: page.label || 'Seite ' + n }); } } finally { try { doc.destroy(); } catch (e) {} }
    if (!classes.some(c => c.students.length)) throw new Error('Im PDF wurden keine Namen gefunden (erwartet: Klassenliste „Nachname, Vorname (m/w)“ oder Kursliste). Enthält das PDF echten Text (kein eingescanntes Bild)?');
    for (const c of classes) { c.counts = { w: 0, m: 0, d: 0 }; for (const s of c.students) if (s.gender) c.counts[s.gender]++;
      c.matches = c.kind === 'course' ? c.numbers.every((v, i) => v === i + 1) : !c.foot || (c.foot.w === c.counts.w && c.foot.m === c.counts.m && c.foot.d === c.counts.d);
      c.classPart = c.kind === 'course' ? ((c.description.match(/(?:^|\s)(\d{1,2}[a-z])(?=\s|$)/i) || [])[1] || '') : c.label; }
    return classes.filter(c => c.students.length);
  }
  // Excel-Liste: erstes Blatt als Tabulator-Text
  async function readXlsx(file) {
    const book = await XL.load(await file.arrayBuffer()), sh = book.sheets.find(s => !s.hidden) || book.sheets[0], cells = book.cells[sh.name], rows = new Map();
    for (const [ref, c] of cells) { const p = XL.splitRef(ref); if (!p || c.v == null || c.v === '') continue; if (!rows.has(p.r)) rows.set(p.r, []); rows.get(p.r)[p.c - 1] = String(c.v); }
    return [...rows.keys()].sort((a, b) => a - b).map(r => Array.from(rows.get(r), v => v || '').join('\t')).filter(l => l.trim() && !/^(name|nachname)\b/i.test(l.trim())).join('\n');
  }
  const G = { m: 'männlich', w: 'weiblich', d: 'divers' };
  const split = full => { const i = full.indexOf(','); return i < 0 ? { name: full.trim(), vorname: '' } : { name: full.slice(0, i).trim(), vorname: full.slice(i + 1).trim() }; };

  // ---------- Dialog ----------
  function open(opts) {
    opts = opts || {};
    let classes = null, sel = new Set(), textMode = false;
    dialog(`<h2>Schülerliste importieren</h2>
      <p class="muted small just">Am einfachsten mit den Klassen- oder Kurslisten der Schule als PDF – wie im Classroom-Manager. Bei einer Exkursion mit mehreren Klassen einfach alle betroffenen Klassen ankreuzen. Alles bleibt auf diesem Gerät.</p>
      <div class="flex" style="margin:12px 0"><button class="btn primary" id="rlPdf">${ICON.up}PDF der Schule wählen …</button><button class="btn" id="rlXlsx">Excel-Datei …</button><button class="btn" id="rlText">Text einfügen</button></div>
      <input type="file" id="rlFile" hidden><div id="rlBody"></div>
      <div class="flex" style="justify-content:flex-end;margin-top:16px"><button class="btn" onclick="this.closest('dialog').close()">Abbrechen</button><button class="btn primary" id="rlOk" disabled>Übernehmen</button></div>`);
    const body = $('#rlBody'), ok = $('#rlOk'), inp = $('#rlFile');
    const people = () => {
      if (textMode) { const l = parseList($('#plTxt').value, $('#plOrder').value), kl = $('#plKl').value.trim(); return l.map(x => ({ ...x, klasse: x.klasse || kl })); }
      if (!classes) return [];
      return [...sel].sort((a, b) => a - b).flatMap(i => { const c = classes[i]; return c.students.map(s => { const n = split(s.name); return { ...n, klasse: c.kind === 'course' ? (c.classPart || c.label) : c.label, geschlecht: G[s.gender] || GENDER.guess(n.vorname), guessed: !s.gender }; }); });
    };
    const summary = () => { const p = people(); ok.disabled = !p.length; ok.textContent = p.length ? `${p.length} übernehmen` : 'Übernehmen'; const s = $('#rlSum'); if (!s) return;
      const m = p.filter(x => x.geschlecht === 'männlich').length, w = p.filter(x => x.geschlecht === 'weiblich').length, o = p.length - m - w, g = p.filter(x => x.guessed && x.geschlecht).length;
      s.innerHTML = p.length ? `${p.length} Schüler/innen · ${w} w, ${m} m${o ? `, ${o} ohne Angabe` : ''}${g ? ` · ${g}× Geschlecht aus dem Vornamen vorgeschlagen – bitte prüfen` : ''}` : 'Bitte mindestens eine Klasse ankreuzen.'; };
    function drawClasses() {
      textMode = false;
      body.innerHTML = `<div class="muted small" style="margin-bottom:6px">${classes.length} ${classes.length === 1 ? 'Liste' : 'Listen'} im PDF:</div><div class="rl-list">${classes.map((c, i) => {
        const n = c.counts, parts = c.kind === 'course' ? `${c.students.length} Schüler/innen` : `${c.students.length} · ${n.w} w, ${n.m} m${n.d ? ', ' + n.d + ' d' : ''}`;
        return `<label class="check${sel.has(i) ? ' on' : ''}"><input type="checkbox" data-c="${i}"${sel.has(i) ? ' checked' : ''}><span><b>${esc(c.kind === 'course' ? c.label + ' – ' + c.description : 'Klasse ' + c.label)}</b><small>${esc(parts)}${c.matches ? (c.foot ? ' · stimmt mit der Fußzeile überein' : c.kind === 'course' ? ' · Nummerierung lückenlos' : '') : ' · <span class="bad">Achtung: bitte mit dem PDF vergleichen</span>'}</small></span></label>`; }).join('')}</div>
        <div class="msg info" style="margin-top:10px"><div id="rlSum"></div></div>`;
      body.querySelectorAll('[data-c]').forEach(cb => cb.onchange = () => { const i = +cb.dataset.c; cb.checked ? sel.add(i) : sel.delete(i); cb.closest('.check').classList.toggle('on', cb.checked); summary(); });
      summary();
    }
    function drawText(txt) {
      textMode = true;
      body.innerHTML = `<div class="flex" style="margin:8px 0"><span class="small muted">Ohne Komma bedeutet die Reihenfolge:</span><select id="plOrder"><option value="nv">Nachname Vorname</option><option value="vn">Vorname Nachname</option></select><span class="small muted">Klasse für alle:</span><input type="text" id="plKl" class="w-s" placeholder="7a"></div>
        <textarea id="plTxt" rows="9" placeholder="Muster, Anna (w)\nBeispiel, Ben (m)"></textarea><div class="msg info" style="margin-top:10px"><div id="rlSum"></div></div>`;
      $('#plTxt').value = (txt || '').replace(/\s*\(\s*([mwd])\s*\)\s*$/gim, '\t$1');
      ['plTxt', 'plOrder', 'plKl'].forEach(id => $('#' + id).addEventListener('input', summary)); summary();
    }
    $('#rlPdf').onclick = () => { inp.accept = 'application/pdf,.pdf'; inp.click(); };
    $('#rlXlsx').onclick = () => { inp.accept = '.xlsx,.csv,.txt'; inp.click(); };
    $('#rlText').onclick = () => drawText('');
    inp.onchange = async () => { const f = inp.files[0]; inp.value = ''; if (!f) return;
      try { if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') { body.innerHTML = '<p class="muted">PDF wird gelesen …</p>'; classes = await readPdf(f); sel = new Set(classes.length === 1 ? [0] : []); drawClasses(); }
        else if (/\.xlsx$/i.test(f.name)) drawText(await readXlsx(f)); else drawText((await f.text()).replace(/^﻿/, '')); }
      catch (e) { body.innerHTML = UI.msg('bad', esc(e.message)); } };
    ok.onclick = () => { const d = P(), have = new Set(d.schueler.map(x => (x.name + '|' + x.vorname).toLowerCase())); let n = 0, dup = 0;
      for (const x of people()) { const k = (x.name + '|' + x.vorname).toLowerCase(); if (have.has(k)) { dup++; continue; } have.add(k); n++;
        d.schueler.push({ id: MODEL.uid(), name: x.name, vorname: x.vorname, klasse: x.klasse || '', geschlecht: x.geschlecht || '', geb: '', but: false, e1: null, e2: null, e3: null, teilnahme: 'ja', rueck: '', teilSpende: null, stornoRRV: null, stornoKosten: null }); }
      let cnt = '';
      if (opts.counts || (d.susM == null && d.susW == null) || ((d.susM || 0) + (d.susW || 0) === 0)) { const l = d.schueler.filter(x => x.teilnahme !== 'Storno' && x.teilnahme !== 'Erstattung'); d.susM = l.filter(x => x.geschlecht === 'männlich').length; d.susW = l.length - d.susM; cnt = ` · Anzahl: ${d.susM} m, ${d.susW} w`; }
      $('#dlg').close(); dirty(); render(); toast(`${n} Schüler/innen übernommen${dup ? ` (${dup} waren schon in der Liste)` : ''}${cnt}`); };
  }
  return { open, readPdf };
})();
ACT.pasteList = () => ROSTER.open();
ACT.pasteListCount = () => ROSTER.open({ counts: true });
