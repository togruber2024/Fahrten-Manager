// ---------- Die Schritte des Assistenten ----------
const has = v => v != null && v !== '';
const P = () => CUR.trip.d;
const pers = id => MODEL.personById(P(), id);
const fullName = p => p ? [p.anrede, p.titel, p.vorname, p.nachname].filter(Boolean).join(' ') : '';
const L = MODEL.LISTS;

function kostenTabelle(kind, base) { // kind: 'aus'|'ein'; base: 'ausgaben'|'abrAusgaben' …
  const d = P(), rows = d[base] || [], isAus = kind === 'aus', sh = base.startsWith('abr') ? 'Abrechnung' : 'Kostenplan', r0 = isAus ? 26 : 14, max = isAus ? 15 : 8;
  const artSel = (i, x) => `<select data-b="${base}.${i}.art"><option value="">Art …</option>${L.kostenart.map(a => `<option value="${a}"${x.art === a ? ' selected' : ''}>${a} – ${esc(MODEL.KOSTENART_TEXT[a])}</option>`).join('')}</select>`;
  const zus = (i, x) => `<select data-b="${base}.${i}.zuschuss"><option value=""></option><option value="ja"${x.zuschuss === 'ja' ? ' selected' : ''}>ja</option><option value="nein"${x.zuschuss === 'nein' ? ' selected' : ''}>nein</option></select>`;
  let h = `<div class="tbl-wrap"><table><thead><tr><th style="min-width:220px">${isAus ? 'Ausgabe' : 'Einnahme'}</th><th>${isAus ? 'Art' : 'Zuschuss Dritter?'}</th><th class="num">Betrag für<br>die Gruppe</th><th class="num">pro<br>Schüler/in</th><th class="num">pro<br>Lehrkraft</th><th class="num">Gesamt</th><th class="num">pro Person</th><th></th></tr></thead><tbody>`;
  rows.forEach((x, i) => { const r = r0 + i;
    h += `<tr><td><input type="text" data-b="${base}.${i}.text" value="${esc(x.text)}" placeholder="${isAus ? 'z. B. Busfahrt' : 'z. B. Zuschuss Förderverein'}"></td><td style="min-width:${isAus ? 210 : 90}px">${isAus ? artSel(i, x) : zus(i, x)}</td>
    <td class="num">${x.art === 'RRV' ? '<span class="muted tiny">nur pro Person</span>' : `<input type="text" inputmode="decimal" class="num" data-t="num" data-live-in data-b="${base}.${i}.gruppe" value="${esc(numDe(x.gruppe))}">`}</td>
    <td class="num"><input type="text" inputmode="decimal" class="num" data-t="num" data-live-in data-b="${base}.${i}.sus" value="${esc(numDe(x.sus))}"></td>
    <td class="num"><input type="text" inputmode="decimal" class="num" data-t="num" data-live-in data-b="${base}.${i}.lk" value="${esc(numDe(x.lk))}"></td>
    <td class="num">${UI.live(sh, 'G' + r, 'eur')}</td><td class="num">${UI.live(sh, 'H' + r, 'eur')}</td><td><button class="x" data-act="delRow" data-list="${base}" data-i="${i}" title="Zeile löschen">×</button></td></tr>`; });
  h += `<tr class="sum"><td colspan="5">Summe ${isAus ? 'Ausgaben' : 'Einnahmen (ohne Teilnahmebeiträge)'}</td><td class="num"><span data-livefn="${kind}Sum_${base}">${LIVE[kind + 'Sum_' + base] ? LIVE[kind + 'Sum_' + base]() : ''}</span></td><td></td><td></td></tr></tbody></table></div>`;
  h += rows.length < max ? `<div style="margin-top:8px" class="flex"><button class="btn sm" data-act="addRow" data-list="${base}">${ICON.plus}${isAus ? 'Ausgabe' : 'Einnahme'} hinzufügen</button>${isAus ? '<span class="muted tiny">Gruppenbetrag ODER Einzelbeträge pro Person eintragen.</span>' : ''}</div>` : '';
  return h;
}
const sumRows = (sh, r0, r1) => { let s = 0; for (let r = r0; r <= r1; r++) { const v = V(sh, 'G' + r); if (isNum(v)) s += v; } return s; };
LIVE.ausSum_ausgaben = () => eur(sumRows('Kostenplan', 26, 40));
LIVE.einSum_einnahmen = () => eur(sumRows('Kostenplan', 14, 21));
LIVE.ausSum_abrAusgaben = () => eur(sumRows('Abrechnung', 26, 40));
LIVE.einSum_abrEinnahmen = () => eur(sumRows('Abrechnung', 14, 21));
ACT.addRow = el => { const d = P(), k = el.dataset.list; if (!d[k]) d[k] = JSON.parse(JSON.stringify(k === 'abrAusgaben' ? d.ausgaben : k === 'abrEinnahmen' ? d.einnahmen : [])); d[k].push(k.toLowerCase().includes('aus') ? { text: '', art: '', gruppe: null, sus: null, lk: null } : { text: '', zuschuss: '', gruppe: null, sus: null, lk: null }); dirty(); render(); };
ACT.delRow = el => { const d = P(); d[el.dataset.list].splice(+el.dataset.i, 1); dirty(); render(); };

// ---- Personen ----
function personCard(p, i) {
  const b = `personen.${i}`;
  return `<div class="card" style="padding:14px 16px;margin:10px 0"><div class="row">
    ${UI.f('Anrede', `<select data-b="${b}.anrede"><option value=""></option>${['Herr', 'Frau'].map(a => `<option${p.anrede === a ? ' selected' : ''}>${a}</option>`).join('')}</select>`)}
    ${UI.f('Titel', `<input type="text" class="w-s" data-b="${b}.titel" value="${esc(p.titel || '')}" placeholder="Dr.">`)}
    ${UI.f('Vorname', `<input type="text" class="w-m" data-b="${b}.vorname" value="${esc(p.vorname)}">`)}
    ${UI.f('Nachname', `<input type="text" class="w-m" data-b="${b}.nachname" value="${esc(p.nachname)}">`)}
    ${UI.f('Kürzel', `<input type="text" class="w-s" data-b="${b}.kuerzel" value="${esc(p.kuerzel)}">`)}
    <button class="x" data-act="delPerson" data-i="${i}" title="Person entfernen" style="margin-bottom:6px">×</button></div>
    <div class="flex" style="margin-top:6px">${UI.bool(b + '.bp', 'Externe Begleitperson (keine Lehrkraft)')}${UI.bool(b + '.keineAussetzung', 'Keine Zahlungsaussetzung', 'Nur ankreuzen, wenn die Person ihren Beitrag wie die Schüler/innen selbst einzahlt.')}</div></div>`;
}
ACT.addPerson = () => { P().personen.push({ id: MODEL.uid(), anrede: '', titel: '', vorname: '', nachname: '', kuerzel: '', geb: '', bp: false, keineAussetzung: false, trennungsgeld: false, rlsb: null, rkr: {} }); dirty(); render(); };
ACT.delPerson = el => { const d = P(), p = d.personen[+el.dataset.i]; d.personen.splice(+el.dataset.i, 1); d.gruppen.forEach(g => { if (g.lk1 === p.id) g.lk1 = ''; if (g.lk2 === p.id) g.lk2 = ''; }); dirty(); render(); };
ACT.addGroup = () => { P().gruppen.push({ klasse: '', lk1: '', lk2: '' }); dirty(); render(); };
ACT.delGroup = el => { P().gruppen.splice(+el.dataset.i, 1); dirty(); render(); };
const personOpts = (path) => { const v = getP(P(), path) || ''; return `<select data-b="${path}"><option value="">–</option>${P().personen.map(p => `<option value="${p.id}"${p.id === v ? ' selected' : ''}>${esc(fullName(p) || '(ohne Namen)')}</option>`).join('')}</select>`; };

// ---- Schülerliste ----
function parseList(txt, order) {
  const out = [];
  for (let line of txt.split(/\r?\n/)) {
    line = line.trim(); if (!line) continue;
    let parts = line.includes('\t') ? line.split('\t') : line.includes(';') ? line.split(';') : null;
    let name = '', vorname = '', klasse = '', g = '';
    if (!parts) { const m = /^([^,]+),\s*(.+)$/.exec(line); if (m) parts = [m[1], ...m[2].split(/\s+/)]; else parts = line.split(/\s+/); if (!m && order === 'vn') { /* Vorname Nachname */ } }
    parts = parts.map(s => s.trim()).filter(Boolean);
    const rest = [];
    for (const t of parts) { if (/^\(?(m|w|d|männlich|weiblich|divers)\)?$/i.test(t)) g = { m: 'männlich', w: 'weiblich', d: 'divers' }[t.replace('(', '')[0].toLowerCase()]; else if (/^(\d{1,2}[a-zA-Z]{0,2}|[A-Z]{1,3}\d[a-z]?\d{0,2}|Jg\.?\s*\d+)$/.test(t) && rest.length >= 2) klasse = t; else rest.push(t); }
    if (line.includes(',') && !line.includes('\t') && !line.includes(';')) { name = rest[0] || ''; vorname = rest.slice(1).join(' '); }
    else if (parts.length > 1 && (line.includes('\t') || line.includes(';'))) { if ((rest[0] || '').includes(',')) { const i = rest[0].indexOf(','); name = rest[0].slice(0, i).trim(); vorname = rest[0].slice(i + 1).trim(); if (!klasse && rest[1]) klasse = rest[1]; } else { name = rest[0] || ''; vorname = rest[1] || ''; if (!klasse && rest[2]) klasse = rest[2]; } }
    else if (order === 'vn') { name = rest[rest.length - 1] || ''; vorname = rest.slice(0, -1).join(' '); }
    else { name = rest[0] || ''; vorname = rest.slice(1).join(' '); }
    if (name || vorname) out.push({ name, vorname, klasse, geschlecht: g });
  }
  return out;
}
ACT.pasteList = () => {
  dialog(`<h2>Schülerliste einfügen</h2><p class="muted small just">Eine Zeile pro Schüler/in. Am einfachsten aus Excel kopieren (Spalten Name, Vorname, Klasse, Geschlecht) oder aus einer PDF-Liste im Format „Nachname, Vorname“. Klasse (z. B. 10b) und Geschlecht (m/w/d) werden erkannt, wenn sie in der Zeile stehen.</p>
  <div class="flex" style="margin:8px 0"><span class="small muted">Ohne Komma bedeutet die Reihenfolge:</span><select id="plOrder"><option value="nv">Nachname Vorname</option><option value="vn">Vorname Nachname</option></select></div>
  <div class="flex" style="margin:8px 0"><span class="small muted">Klasse für alle (falls nicht in der Liste):</span><input type="text" id="plKl" class="w-s" placeholder="10a"></div>
  <textarea id="plTxt" rows="10" placeholder="Muster, Anna\tw\nBeispiel, Ben\tm"></textarea><div id="plPrev" class="small muted" style="margin-top:6px"></div>
  <div class="flex" style="justify-content:flex-end;margin-top:14px"><button class="btn" onclick="this.closest('dialog').close()">Abbrechen</button><button class="btn primary" id="plOk">Übernehmen</button></div>`);
  const prev = () => { const l = parseList($('#plTxt').value, $('#plOrder').value); $('#plPrev').textContent = l.length ? `${l.length} Einträge erkannt, z. B. Name „${l[0].name}“, Vorname „${l[0].vorname}“${l[0].klasse ? ', Klasse ' + l[0].klasse : ''}${l[0].geschlecht ? ', ' + l[0].geschlecht : ''}` : ''; };
  $('#plTxt').oninput = prev; $('#plOrder').onchange = prev;
  $('#plOk').onclick = () => { const l = parseList($('#plTxt').value, $('#plOrder').value), kl = $('#plKl').value.trim(); const d = P();
    l.forEach(x => d.schueler.push({ id: MODEL.uid(), name: x.name, vorname: x.vorname, klasse: x.klasse || kl, geschlecht: x.geschlecht, geb: '', but: false, e1: null, e2: null, e3: null, teilnahme: 'ja', rueck: '', teilSpende: null, stornoRRV: null, stornoKosten: null }));
    $('#dlg').close(); dirty(); render(); toast(l.length + ' Schüler/innen übernommen'); };
};
ACT.addStudent = () => { P().schueler.push({ id: MODEL.uid(), name: '', vorname: '', klasse: '', geschlecht: '', geb: '', but: false, e1: null, e2: null, e3: null, teilnahme: 'ja', rueck: '', teilSpende: null, stornoRRV: null, stornoKosten: null }); dirty(); render(); };
ACT.delStudent = el => { P().schueler.splice(+el.dataset.i, 1); dirty(); render(); };
ACT.sortStudents = () => { P().schueler.sort((a, b) => (a.klasse || '').localeCompare(b.klasse || '', 'de') || a.name.localeCompare(b.name, 'de') || a.vorname.localeCompare(b.vorname, 'de')); dirty(); render(); };
ACT.setG = el => { const x = P().schueler[+el.dataset.i]; x.geschlecht = x.geschlecht === el.dataset.v ? '' : el.dataset.v; dirty(); render(); };
ACT.payQuick = el => { const d = P(), x = d.schueler[+el.dataset.i], k = el.dataset.k; x[k] = +el.dataset.v; dirty(); render(); };
function anzListe(d) {
  if (!d.schueler.length) return `<div class="flex" style="margin-top:10px"><button class="btn" data-act="pasteListCount">${ICON.up}Aus Schülerliste übernehmen …</button></div>`;
  const l = d.schueler.filter(x => x.teilnahme !== 'Storno' && x.teilnahme !== 'Erstattung'), m = l.filter(x => x.geschlecht === 'männlich').length, w = l.length - m, gleich = (d.susM || 0) === m && (d.susW || 0) === w;
  return `<div style="margin-top:10px">` + UI.msg(gleich ? 'ok' : 'warn', `In der Teilnehmerliste stehen schon ${l.length} Schüler/innen (${m} m, ${w} w/d).` + (gleich ? ' Die Anzahl oben stimmt damit überein.' : ` <button class="btn sm" data-act="takeCounts">Anzahl übernehmen</button>`) + ` <button class="btn sm" data-act="pasteListCount">Weitere Klasse einlesen …</button> <span class="small">Wer sich später nicht anmeldet, einfach in der Teilnehmerliste löschen.</span>`) + `</div>`;
}
ACT.takeCounts = () => { const d = P(), l = d.schueler.filter(x => x.teilnahme !== 'Storno' && x.teilnahme !== 'Erstattung'); d.susM = l.filter(x => x.geschlecht === 'männlich').length; d.susW = l.filter(x => x.geschlecht === 'weiblich').length + l.filter(x => x.geschlecht === 'divers').length; dirty(); render(); toast('Anzahl im Kostenplan aktualisiert'); };
ACT.copyPlan = () => { const d = P(); d.abrEinnahmen = JSON.parse(JSON.stringify(d.einnahmen)); d.abrAusgaben = JSON.parse(JSON.stringify(d.ausgaben)); dirty(); render(); toast('Werte aus dem Kostenplan übernommen'); };
ACT.setRueckAll = el => { const d = P(); d.schueler.forEach(x => { if (x.teilnahme === 'Storno' || x.teilnahme === 'Erstattung') return; if (el.dataset.mode === 'but' && x.but) x.rueck = 'voll'; if (el.dataset.mode === 'rest' && !x.rueck) x.rueck = x.but ? 'voll' : 'spende'; }); dirty(); render(); };
ACT.exportRKR = el => { const d = P(), p = pers(el.dataset.id); exportExcel({ rkrId: p.id }, `RKR ${p.nachname} - ${CUR.trip.fileName || tripName(CUR.trip) + '.xlsx'}`); };
ACT.printErkl = () => printErklaerung();
ACT.rateDefault = () => { P().rate1 = null; dirty(); render(); };

// Restbetrag der Abrechnung genau 0 (z. B. Tagesexkursion ohne Puffer) → kein Elternbrief zur Abrechnung nötig
function restNull(d) { if (!CUR || !CUR.book || CUR.trip.d !== d) return false; const r = V('Abrechnung', 'H43'); return isNum(r) && Math.abs(r) < 0.005; }

// ---------- Tagesexkursion: unnötige Angaben passend vorbelegen ----------
function applyTagDefaults(d) {
  let ch = false; const set = (k, v) => { if (!d[k]) { d[k] = v; ch = true; } };
  set('rrv', 'nein'); set('raten', 'nein'); set('lkZahlen', 'nein'); set('verpflegung', 'ohne'); set('fahrrad', 'nein'); set('schwimmen', 'nein'); set('land', 'Inland');
  if (d.alternativ) { d.alternativ = ''; ch = true; }
  if (ch) dirty();
}

// ---------- Schritte ----------
const STEPS = [
// ===== Phase 1: Planung =====
{ id: 'vor', phase: 1, title: 'Vorüberlegungen', sub: 'Absprachen & Angebote',
  intro: 'Bevor Zahlen eingetragen werden: kurz mit allen Beteiligten abstimmen und Angebote einholen.',
  status: d => ['c1', 'c3', 'c4', 'c5'].every(k => d.done[k]) ? 'done' : '',
  render: d => UI.todo('c1', 'Mit den mitreisenden Klassenleitungen/Lehrkräften abgesprochen') + UI.orig([['B', 5]]) +
    UI.todo('c2', 'Planungsdatei liegt im Gruppenordner', 'Diese Datei wurde hier geöffnet.') + UI.orig([['B', 7]]) +
    UI.todo('c3', 'Zeitraum mit der zuständigen Koordination abgesprochen') + UI.orig([['B', 9]]) +
    UI.todo('c4', 'Angebote eingeholt (am besten mindestens drei per Mail)', 'Auch eine Absage zählt als Angebot.') + UI.orig([['B', 11]]) +
    UI.todo('c5', 'Günstigstes Angebot ausgewählt (ggf. nachverhandelt)') + UI.orig([['B', 13]]) },
{ id: 'eck', phase: 1, title: 'Eckdaten der Fahrt', sub: 'Art, Ziel, Datum, Klassen',
  status: d => d.art && d.ziel && d.von && d.klassen && d.land ? 'done' : '',
  render: d => {
    const dauer = d.von && d.bis ? daysBetween(d.von, d.bis) + 1 : d.von ? 1 : 0;
    return UI.q('Welche Art von Fahrt ist es?', '', UI.chips('art', L.art)) +
      (d.art === 'Sonstiges' ? UI.q('Welche sonstige Schulveranstaltung?', 'Erscheint im Antrag auf Genehmigung.', UI.text('sonstigeArt')) : '') +
      UI.q('Wohin geht es?', 'Der Ort erscheint in allen Elternbriefen und im Antrag.', `<div class="row">${UI.f('Wort davor im Elternbrief', UI.sel('praep', L.praep, { empty: '–' }))}${UI.f('Ziel', UI.text('ziel', { ph: 'z. B. Hamburg', cls: 'w-m' }))}</div>
        <div class="orig">Im Brief steht dann: „… ${esc(d.art === 'Kennenlerntage' ? 'zu den Kennenlerntagen' : 'zur ' + (d.art || 'Klassenfahrt'))} ${esc(d.praep || 'nach')} ${esc(d.ziel || 'Ziel')}“</div>`) +
      UI.q('Wann?', 'Bei einer Tagesfahrt nur das erste Datum eintragen.', `<div class="row">${UI.f('am / vom', UI.date('von'))}${UI.f('bis', UI.date('bis', { min: d.von }))}<span class="muted small" style="padding-bottom:10px">${dauer ? dauer + (dauer === 1 ? ' Tag' : ' Tage') : ''}</span></div>` + (d.bis && d.von && d.bis < d.von ? UI.msg('bad', 'Das Ende liegt vor dem Beginn.') : '')) +
      (d.art === 'Exkursion' && d.von && (!d.bis || d.bis === d.von) ? (isTag(d) ? UI.msg('ok', `<b>Tagesexkursion erkannt.</b> Der Assistent zeigt nur die nötigen Fragen und belegt den Rest passend vor (keine Raten, keine Versicherung, keine Übernachtung/Verpflegung, kein Elternbrief 2). <button class="btn sm" data-set="tagAus" data-val="1">Alle Fragen zeigen</button>`) : UI.msg('info', `Alle Fragen werden gezeigt. <button class="btn sm" data-set="tagAus" data-val="">Vereinfachten Ablauf für Tagesexkursionen nutzen</button>`)) : '') +
      UI.q('Inland oder Ausland?', 'Wichtig für Genehmigung, Tagegeld und Ausweispflicht.', UI.seg('land', L.land)) +
      UI.q('Welche Klassen/Kurse fahren mit?', 'So wie es oben im Kostenplan stehen soll, z. B. „10a, 10b“ oder „Jg. 12, EK1e28“.', UI.text('klassen', { ph: '10a, 10b' }));
  } },
{ id: 'beg', phase: 1, title: 'Begleitung', sub: 'Lehrkräfte & Begleitpersonen',
  intro: 'Wer begleitet die Fahrt? Pro Klasse/Kurs gibt es eine verantwortliche Person (meist die Klassenleitung) und ggf. eine zweite.',
  status: d => d.gruppen.some(g => MODEL.personById(d, g.lk1)) && d.personen.every(p => p.anrede && p.nachname) ? 'done' : '',
  render: d => {
    let h = `<h3>Personen</h3>` + d.personen.map(personCard).join('') + `<button class="btn sm" data-act="addPerson">${ICON.plus}Person hinzufügen</button>`;
    h += `<h3 style="margin-top:24px">Klassen/Kurse und Aufsicht</h3><p class="muted small just">Die erste Person der ersten Zeile gilt als verantwortliche Lehrkraft der Fahrt (Kostenplan, Unterschriften, Briefe).</p>
      <div class="tbl-wrap"><table><thead><tr><th>Klasse/Kurs</th><th>verantwortlich</th><th>2. Lehrkraft/Begleitperson</th><th></th></tr></thead><tbody>${d.gruppen.map((g, i) => `<tr><td><input type="text" data-b="gruppen.${i}.klasse" value="${esc(g.klasse)}" placeholder="10a"></td><td>${personOpts(`gruppen.${i}.lk1`)}</td><td>${personOpts(`gruppen.${i}.lk2`)}</td><td><button class="x" data-act="delGroup" data-i="${i}">×</button></td></tr>`).join('')}</tbody></table></div>
      ${d.gruppen.length < 5 ? `<button class="btn sm" style="margin-top:8px" data-act="addGroup">${ICON.plus}Klasse/Kurs hinzufügen</button>` : ''}`;
    const v = MODEL.verantwortlich(d);
    if (v) h += UI.msg('info', `Verantwortlich: <b>${esc(fullName(v))}</b> · weitere Lehrkräfte im Kostenplan: ${esc(MODEL.alleLk(d).filter(p => p !== v).map(p => p.kuerzel || p.nachname).join(', ') || '–')}`);
    const ohne = d.personen.filter(p => !d.gruppen.some(g => g.lk1 === p.id || g.lk2 === p.id));
    if (ohne.length) h += UI.msg('warn', 'Noch keiner Klasse zugeordnet: ' + ohne.map(p => esc(fullName(p) || '(ohne Namen)')).join(', ') + '. Nur zugeordnete Personen erscheinen im Antrag und in den Briefen.');
    return h + UI.excel([['Angaben', 'B40']]);
  } },
{ id: 'anz', phase: 1, title: 'Teilnehmerzahl', sub: 'geplante Anzahl',
  intro: 'Die Kosten pro Person hängen von der Anzahl ab. Entweder eine Schätzung eintragen oder gleich die Klassenlisten einlesen – dann sind die Namen für die Teilnehmerliste schon da.',
  status: d => has(d.susM) || has(d.susW) ? 'done' : '',
  render: d => UI.q('Wie viele Schülerinnen und Schüler fahren voraussichtlich mit?', d.schueler.length ? '' : 'Tipp: Die Klassenlisten der Schule (PDF) einlesen – dann stehen die Zahlen hier und alle Namen schon in der Teilnehmerliste.', `<div class="row">${UI.f('männlich', UI.num('susM'))}${UI.f('weiblich', UI.num('susW'))}</div>` + anzListe(d)) +
    UI.q('Begleitung', 'Ergibt sich aus dem Schritt „Begleitung“.', `<div class="muted">${MODEL.alleLk(d).length} Person(en): ${MODEL.alleLk(d).filter(p => MODEL.gender(p) === 'männlich').length} männlich, ${MODEL.alleLk(d).filter(p => MODEL.gender(p) === 'weiblich').length} weiblich</div>`) +
    UI.msg('info', `Teilnehmende insgesamt: <b>${UI.live('Kostenplan', 'H9', 'int')}</b>`) },
{ id: 'kos', phase: 1, title: 'Kosten', sub: 'Ausgaben & Zuschüsse',
  intro: 'Alle erwarteten Kosten eintragen. Freiplätze und Einzelzimmer der Lehrkräfte werden auf alle Teilnehmenden umgelegt.',
  status: d => d.ausgaben.some(x => x.art && (has(x.gruppe) || has(x.sus) || has(x.lk))) ? 'done' : '',
  render: d => {
    const pausch = d.ausgaben.some(x => ['P', 'Fk/Ü', 'Fk/Nk', 'Ü/Nk'].includes(x.art));
    return `<h3>Ausgaben</h3>` + kostenTabelle('aus', 'ausgaben') +
      `<details style="margin-top:10px"><summary class="small" style="cursor:pointer;color:var(--ui)">Welche Art passt?</summary><div class="small muted just" style="margin-top:6px">
      <b>Einzelpreise</b> (Fk Fahrtkosten, Ü Übernachtung, Nk Nebenkosten wie Eintritte, RRV Reiserücktrittsversicherung): jede Position getrennt. Die RRV immer pro Person eintragen.<br>
      <b>P Pauschalreise</b>: Fahrt, Übernachtung und Nebenkosten kommen als eine Summe vom Reisebüro.<br>
      <b>Pauschalen Fk/Ü, Fk/Nk, Ü/Nk</b>: zwei Bestandteile pauschal, der dritte getrennt.<br>
      Achtung bei Nebenkosten: Lehrkräfte bekommen als Nebenkostenpauschale nur bis 10 € am Tag und höchstens 30 € je Woche erstattet. Bei Pauschalen werden die tatsächlichen Nebenkosten voll erstattet – der Veranstalter muss dann bescheinigen, dass er die Bestandteile nicht einzeln ausweisen kann.<br>
      PKW nur in zwingenden Fällen (0,25 €/km, gesondert genehmigen lassen); die Kosten werden auf alle umgelegt.</div></details>` +
      (pausch ? UI.q('Enthalten die Pauschalen Eintritte?', 'Wichtig für die spätere Reisekostenabrechnung der Lehrkräfte.', UI.yn('eintritte')) : '') +
      `<h3>Einnahmen</h3><p class="muted small">Zuschüsse von Gemeinde, Förderverein, Austauschwerk usw. (die Teilnahmebeiträge kommen im nächsten Schritt).</p>` + kostenTabelle('ein', 'einnahmen') +
      UI.excel([['Kostenplan', 'A24']].filter(() => /^Fehler/.test(VS('Kostenplan', 'A24'))));
  } },
{ id: 'bei', phase: 1, title: 'Teilnahmebeitrag', sub: 'Kosten pro Person',
  intro: 'Die Datei teilt die Ausgaben (abzüglich Zuschüsse) durch alle Teilnehmenden. Der Beitrag sollte etwas darüber liegen, damit ein kleiner Puffer bleibt.',
  status: d => has(d.beitrag) ? 'done' : '',
  render: d => {
    const k = V('Kostenplan', 'H42'), sug = isNum(k) && k > 0 ? Math.ceil((k + 5) / 5) * 5 : null;
    return `<div class="grid g3" style="gap:16px;margin-bottom:8px"><div class="card kpi"><div class="l">Ausgaben gesamt</div><div class="v">${UI.live('Kostenplan', 'G41', 'eur')}</div></div>
      <div class="card kpi"><div class="l">Teilnehmende</div><div class="v">${UI.live('Kostenplan', 'H9', 'int')}</div></div>
      <div class="card kpi"><div class="l">Reisekosten pro Person</div><div class="v">${UI.live('Kostenplan', 'H42', 'eur')}</div><div class="d">aufgerundet auf volle Cent</div></div></div>` +
      UI.q('Zahlen die Lehrkräfte den Beitrag auch?', 'Regelfall: Ja – der Beitrag wird vorläufig ausgesetzt und später über die Reisekostenrechnung verrechnet. Bei „Nein“ fahren die Lehrkräfte kostenlos mit: Sie zählen bei den Kosten nicht mit, die Schülerinnen und Schüler tragen die Kosten allein, und die Lehrkräfte verzichten auf die Reisekostenvergütung (keine RKR nötig). Bei Tagesfahrten mit kleinen Beträgen meist sinnvoll, bei Klassenfahrten nicht.',
        UI.seg('lkZahlen', [['ja', 'Ja, mit Zahlungsaussetzung'], ['nein', 'Nein, Lehrkräfte fahren kostenlos mit']])) +
      (MODEL.lkFrei(d) ? UI.msg('info', 'Kostenplan und Abrechnung rechnen jetzt mit 0 Lehrkräften; in der Reisekostenrechnung wird „Verzichtserklärung liegt vor“ angekreuzt. Falls der Kostenplan schon mit Lehrkräften genehmigt wurde, kurz mit der Fahrtenkoordination abstimmen.') + (d.ausgaben.some(x => +x.lk > 0) ? UI.msg('warn', 'Bei den Ausgaben stehen Beträge „pro Lehrkraft“. Die werden jetzt nicht mehr mitgerechnet – falls sie wirklich anfallen, als Gruppenbetrag eintragen.') : '') : '') +
      UI.q('Welchen Teilnahmebeitrag sollen alle zahlen?', 'Empfehlung: ca. 5 bis 15 € Puffer über den Reisekosten.', `<div class="row">${UI.f('Beitrag pro Person (€)', UI.num('beitrag'))}${sug && d.beitrag !== sug ? `<button class="btn sm" data-set="beitrag" data-val="${sug}" style="margin-bottom:4px">${eur(sug)} übernehmen</button>` : ''}</div>`) +
      `<div data-livefn="restMsg">${LIVE.restMsg()}</div>`;
  } },
{ id: 'kpe', phase: 1, title: 'Kostenplan einreichen', sub: 'Genehmigung',
  status: d => d.done.kpGenehmigt ? 'done' : (d.done.kpMail ? 'warn' : ''),
  render: d => {
    const fehlt = []; if (!d.art) fehlt.push('Art der Fahrt'); if (!d.ziel) fehlt.push('Ziel'); if (!d.von) fehlt.push('Datum'); if (!MODEL.verantwortlich(d)) fehlt.push('verantwortliche Lehrkraft'); if (!has(d.beitrag)) fehlt.push('Teilnahmebeitrag');
    return (fehlt.length ? UI.msg('warn', 'Es fehlt noch: ' + fehlt.join(', ') + '.') : UI.msg('ok', `Kostenplan vollständig: ${eur(V('Kostenplan', 'H42'))} Reisekosten pro Person, Beitrag ${eur(d.beitrag)}.`)) +
      `<div class="flex" style="margin:14px 0"><button class="btn primary" data-act="export">${ICON.down}Excel speichern</button><span class="muted small">Datei im Fahrtenordner ablegen (vorhandene Datei ersetzen).</span></div>` +
      UI.todo('kpMail', 'Kostenplan mit allen Belegen im Fahrtenordner abgelegt und Mail zur Genehmigung geschickt') + UI.orig([['B', 15, 16]]) +
      UI.todo('kpGenehmigt', 'Kostenplan ist genehmigt') + UI.orig([['B', 18]]);
  } },
// ===== Phase 2: Anmeldung & Zahlungen =====
{ id: 'det', phase: 2, title: 'Reisedetails', sub: d => isTag(d) ? 'Anbieter, Bus, Eintritte' : 'Anbieter, Unterkunft, Verpflegung',
  intro: d => isTag(d) ? 'Diese Angaben stehen später im Elternbrief.' : 'Diese Angaben stehen später im 1. und 2. Elternbrief.',
  status: d => d.orga && d.befoerderung && (d.verpflegung || isTag(d)) && (d.orga === 'eigene Organisation' || d.anbieter) ? 'done' : '',
  render: d => isTag(d) ? UI.q('Wie ist die Exkursion organisiert?', '', UI.seg('orga', L.orga)) +
    (d.orga && d.orga !== 'eigene Organisation' ? UI.q('Reiseunternehmen', 'Steht so im Elternbrief: „Wir haben … Angebote miteinander verglichen und uns für das Reiseunternehmen … entschieden“.', `<div class="row">${UI.f('Anzahl Angebote (als Wort)', UI.sel('angebote', ['zwei', 'drei', 'vier', 'fünf', 'sechs', ['ein', 'nur ein Angebot']], { empty: '–' }))}${UI.f('gewähltes Reiseunternehmen', UI.text('anbieter', { cls: 'w-l' }))}</div>`) : '') +
    UI.q('Womit fahrt ihr?', '', UI.chips('befoerderung', L.befoerderung)) +
    UI.q('Was ist im Preis enthalten?', 'Erscheint im Elternbrief unter „enthalten“ bzw. „nicht enthalten“.', `<div class="row">${UI.f('Eintritte', UI.seg('eintrittLeistung', ['ja', 'teilweise', 'nein', 'nicht geplant']))}${UI.f('Führung', UI.seg('stadtfuehrung', ['ja', 'nein', 'nicht geplant']))}</div>`)
  : UI.q('Wie ist die Fahrt organisiert?', '', UI.seg('orga', L.orga)) +
    (d.orga && d.orga !== 'eigene Organisation' ? UI.q('Reiseunternehmen', 'Steht so im Elternbrief: „Wir haben … Angebote miteinander verglichen und uns für das Reiseunternehmen … entschieden“.', `<div class="row">${UI.f('Anzahl Angebote (als Wort)', UI.sel('angebote', ['zwei', 'drei', 'vier', 'fünf', 'sechs', ['ein', 'nur ein Angebot']], { empty: '–' }))}${UI.f('gewähltes Reiseunternehmen', UI.text('anbieter', { cls: 'w-l' }))}</div>`) : '') +
    UI.q('Hauptbeförderungsmittel', '', UI.chips('befoerderung', L.befoerderung)) +
    UI.q('Unterkunft', '', `<div class="row">${UI.f('Art', UI.sel('unterkunftArt', L.unterkunft))}${UI.f('Name', UI.text('unterkunftName', { cls: 'w-m' }))}${UI.f('ggf. Stadtteil', UI.text('stadtteil', { cls: 'w-m' }))}</div><div class="orig">Im Brief: „Die Unterbringung erfolgt voraussichtlich ${esc(VS('Angaben', 'B68'))}.“</div>`) +
    UI.q('Verpflegung', '', UI.chips('verpflegung', L.verpflegung) + (d.verpflegung && d.verpflegung !== 'ohne' ? `<div class="row" style="margin-top:10px">${UI.f('Erste Mahlzeit am Anreisetag', UI.sel('ersteMahlzeit', L.mahlzeit))}${UI.f('Letzte Mahlzeit am Abreisetag', UI.sel('letzteMahlzeit', L.mahlzeit))}</div>` : '')) +
    UI.q('Was ist im Preis enthalten?', 'Erscheint im Elternbrief unter „enthalten“ bzw. „nicht enthalten“.', `<div class="row">${UI.f('Bettwäsche', UI.seg('bettwaesche', ['ja', 'nein']))}${UI.f('Handtücher', UI.seg('handtuecher', ['ja', 'nein']))}${UI.f('Stadtführung', UI.seg('stadtfuehrung', ['ja', 'nein', 'nicht geplant']))}${UI.f('Eintritte', UI.seg('eintrittLeistung', ['ja', 'teilweise', 'nein', 'nicht geplant']))}</div>`) +
    UI.excel([['Angaben', 'E26'], ['Angaben', 'E30'], ['Angaben', 'B30'], ['Angaben', 'B34']]) },
{ id: 'zah', phase: 2, title: 'Zahlungsweise', sub: d => isTag(d) ? 'Zahlungsziel' : 'Versicherung, Raten, Fristen',
  status: d => d.rrv && d.raten && d.ziel1 && (d.raten === 'nein' || (d.ziel2 && d.alternativ)) && !weekend(d.ziel1) && !weekend(d.ziel2) ? 'done' : '',
  render: d => {
    if (isTag(d)) return UI.msg('info', `Bei einer Tagesexkursion wird der Beitrag von <b>${eur(d.beitrag)}</b> auf einmal überwiesen – ohne Raten und ohne Reiserücktrittsversicherung.`) +
      UI.q('Bis wann soll der Beitrag überwiesen werden?', 'Etwa 14 Tage nach dem Versand des Elternbriefs, nicht an einem Wochenende.', `<div class="row">${UI.date('ziel1')}${!d.ziel1 ? `<button class="btn sm" data-set="ziel1" data-val="${(() => { let x = addDays(todayIso(), 28); while (weekend(x)) x = addDays(x, 1); return x; })()}">in 4 Wochen</button>` : ''}</div>`) +
      UI.excel([['Angaben', 'G17']].filter(() => d.ziel1));
    const rrvPlan = d.ausgaben.some(x => x.art === 'RRV');
    let h = UI.q('Schließt die Schule eine Reiserücktrittsversicherung (RRV) ab?', rrvPlan ? 'Im Kostenplan ist eine RRV eingetragen.' : 'Falls ja: im Kostenplan eine Ausgabe der Art „RRV“ (pro Person) eintragen.', UI.yn('rrv')) +
      UI.excel([['Angaben', 'G7']]);
    const tage = d.von ? daysBetween(todayIso(), d.von) : null;
    h += UI.q('Soll in zwei Raten gezahlt werden?', `Bei Beiträgen bis 120 € oder wenn die Fahrt in weniger als 90 Tagen beginnt, ist das meist nicht sinnvoll.${tage != null ? ` Die Fahrt beginnt in ${tage} Tagen.` : ''}`, UI.yn('raten')) + UI.excel([['Angaben', 'A11']]);
    if (d.raten === 'ja') {
      h += UI.q('Darf alternativ der Gesamtbetrag auf einmal überwiesen werden?', '', UI.yn('alternativ'));
      h += UI.q('Höhe der Anzahlung (1. Rate)', `${esc(VS('Angaben', 'A16').replace(/\n/g, ' '))}. Vorschlag der Datei: ${eur(V('Angaben', 'C15'))}. Sind beide Raten gleich hoch, verschiebt die Datei 5 € von der 1. zur 2. Rate.`,
        `<div class="row">${UI.f('eigene 1. Rate (leer = Vorschlag)', UI.num('rate1'))}${has(d.rate1) ? `<button class="btn sm" data-act="rateDefault" style="margin-bottom:4px">Vorschlag verwenden</button>` : ''}</div>`);
    }
    h += `<div data-livefn="rates">${LIVE.rates()}</div>`;
    h += UI.q(d.raten === 'ja' ? 'Zahlungsziele' : 'Zahlungsziel', 'Das 1. Zahlungsziel sollte etwa 14 Tage nach dem Versand des 1. Elternbriefs liegen und nicht auf ein Wochenende fallen.',
      `<div class="row">${UI.f(d.raten === 'ja' ? '1. Rate bis' : 'Gesamtbetrag bis', UI.date('ziel1'))}${d.raten === 'ja' ? UI.f('2. Rate bis', UI.date('ziel2', { min: d.ziel1 })) : ''}</div>`) +
      UI.excel([['Angaben', 'G17'], ['Angaben', 'G20'], ['Angaben', 'E13'], ['Angaben', 'G11']].filter(([s, r]) => !(r === 'G17' && !d.ziel1)));
    return h;
  } },
{ id: 'bes', phase: 2, title: 'Besonderheiten', sub: 'Einverständnisse, Ausweis',
  intro: 'Daraus entstehen die Zusatzpunkte der Einverständniserklärung.',
  status: d => d.fahrrad && d.schwimmen && d.ausweis && d.versKarte ? 'done' : '',
  render: d => UI.q('Ist eine Fahrradtour geplant?', 'Dann wird das Einverständnis zur Radtour abgefragt (Helmpflicht im jeweiligen Bundesland/Land prüfen).', UI.yn('fahrrad')) +
    UI.q('Ist Schwimmen/Baden geplant?', 'Bei nicht beaufsichtigten Gewässern gelten die „Bestimmungen für den Schulsport“.', UI.yn('schwimmen')) +
    UI.q('Wird ein Ausweis benötigt?', '', UI.seg('ausweis', L.ausweis)) +
    UI.q('Soll die Versichertenkarte mitgenommen werden?', '', UI.yn('versKarte')) +
    UI.q('So erscheinen die Zusatzpunkte in der Erklärung', '', `<div class="letter" style="max-height:none">${esc(VS('Angaben', 'B54'))}</div>`) },
{ id: 'eb1', phase: 2, title: d => isTag(d) ? 'Elternbrief Anmeldung' : 'Elternbrief 1', sub: 'Anmeldung & Erklärung',
  status: d => d.done.eb1 && d.done.erkl2 ? 'done' : (d.done.eb1 ? 'warn' : ''),
  render: d => {
    const miss = VS('Elternbrief1', 'E1');
    let h = UI.q('Bis wann sollen die Eltern zustimmen oder ablehnen?', 'In der Regel bis zu 14 Tage nach Versand.', `<div class="row">${UI.date('frist1', { min: todayIso() })}${!d.frist1 ? `<button class="btn sm" data-set="frist1" data-val="${addDays(todayIso(), 14)}">in 14 Tagen</button>` : ''}</div>`);
    if (miss) h += UI.msg('warn', esc(miss));
    h += UI.letter('Titel', VS('Elternbrief1', 'B4'), 'l1t') + UI.letter('Text', VS('Elternbrief1', 'B6'), 'l1b');
    h += UI.msg('info', 'Im IServ-Elternbriefmodul: Text einfügen und <b>inhaltlich prüfen</b> · unter „Weitere Absender“ das <b>Sekretariat</b> eintragen · Rückmeldung „Zustimmen / Ablehnen“ wählen · Freitextantwort aktivieren.');
    h += `<div class="flex" style="margin:16px 0 6px"><button class="btn" data-act="printErkl">${ICON.print}Einverständniserklärung drucken</button><span class="muted small">2 Seiten, beidseitig drucken (lange Kante).</span></div>`;
    h += UI.todo('eb1', 'Elternbrief 1 über IServ versendet') + UI.orig([['B', 23]]) + UI.todo('erkl1', 'Einverständniserklärung ausgeteilt (Kopie an das Sekretariat)') + UI.todo('erkl2', 'Unterschriebene Erklärungen wieder eingesammelt') + UI.orig([['B', 25, 26]]);
    return h;
  } },
{ id: 'tnl', phase: 2, title: 'Teilnehmerliste', sub: 'Schülerinnen und Schüler',
  intro: 'Wer ist angemeldet? Die Liste wird für Zahlungseingänge, Stornos und die Abrechnung gebraucht.',
  status: d => d.schueler.length && d.schueler.every(x => x.name && x.geschlecht) ? 'done' : (d.schueler.length ? 'warn' : ''),
  render: d => {
    let h = `<div class="flex" style="margin-bottom:12px"><button class="btn primary" data-act="pasteList">${ICON.plus}Schülerliste importieren</button><button class="btn" data-act="addStudent">Einzeln hinzufügen</button>${d.schueler.length > 1 ? `<button class="btn" data-act="sortStudents">Nach Klasse und Name sortieren</button>` : ''}</div>`;
    if (d.schueler.length) {
      const nm = d.schueler.filter(x => !x.geschlecht).length;
      if (nm) h += UI.msg('warn', `Bei ${nm} Person(en) fehlt noch das Geschlecht (wird für die Abrechnung gezählt).`);
      h += `<div class="tbl-wrap"><table><thead><tr><th>#</th><th>Name</th><th>Vorname</th><th>Klasse</th><th>Geschlecht</th><th title="Bildung und Teilhabe">BuT</th><th></th></tr></thead><tbody>${d.schueler.map((x, i) => `<tr><td class="muted tiny">${i + 1}</td>
        <td><input type="text" data-b="schueler.${i}.name" value="${esc(x.name)}"></td><td><input type="text" data-b="schueler.${i}.vorname" value="${esc(x.vorname)}"></td><td style="width:90px"><input type="text" data-b="schueler.${i}.klasse" value="${esc(x.klasse)}"></td>
        <td><div class="seg">${[['männlich', 'm'], ['weiblich', 'w'], ['divers', 'd']].map(([v, l]) => `<button type="button" style="height:32px;padding:0 10px" class="${x.geschlecht === v ? 'on' : ''}" data-act="setG" data-i="${i}" data-v="${v}">${l}</button>`).join('')}</div></td>
        <td><input type="checkbox" data-b="schueler.${i}.but" data-t="bool"${x.but ? ' checked' : ''} title="Zuschuss über Bildung und Teilhabe"></td><td><button class="x" data-act="delStudent" data-i="${i}">×</button></td></tr>`).join('')}</tbody></table></div>`;
      const l = d.schueler.filter(x => x.teilnahme !== 'Storno' && x.teilnahme !== 'Erstattung'), m = l.filter(x => x.geschlecht === 'männlich').length, w = l.length - m;
      h += UI.msg((d.susM || 0) + (d.susW || 0) !== l.length ? 'warn' : 'ok', `${l.length} angemeldet (${m} m, ${w} w/d). Im Kostenplan stehen ${(d.susM || 0) + (d.susW || 0)}.` + ((d.susM || 0) + (d.susW || 0) !== l.length ? ` <button class="btn sm" data-act="takeCounts">Anzahl in den Kostenplan übernehmen</button> <span class="small">Danach den Kostenplan ggf. erneut genehmigen lassen.</span>` : ''));
    }
    h += UI.q('Stichtag für die Altersangabe', 'Meist der erste Reisetag (für „unter 18“).', UI.date('stichtag'));
    h += UI.todo('anmZu', 'Anmeldungen abgeschlossen, Kostenplan bei Bedarf angepasst (Anzahl, Lehrkräfte)') + UI.orig([['B', 28, 30]]);
    return h;
  } },
{ id: 'gen', phase: 2, title: 'Genehmigung & Dienstreise', sub: 'Antrag „GenehmigungDR“',
  status: d => d.done.genEin ? 'done' : (d.zeitBeginn ? 'warn' : ''),
  render: d => {
    let h = UI.q('Beginn und Ende', 'Uhrzeit und ggf. Unterrichtsstunde, zu der die Fahrt beginnt bzw. endet.', `<div class="row">${UI.f('Beginn ' + fmtDate(d.von), UI.time('zeitBeginn'))}${UI.f('Unterrichtsstunde', UI.text('ustdBeginn', { cls: 'w-s', ph: '1.' }))}<span style="width:20px"></span>${UI.f('Ende ' + fmtDate(d.bis || d.von), UI.time('zeitEnde'))}${UI.f('Unterrichtsstunde', UI.text('ustdEnde', { cls: 'w-s' }))}</div>`);
    const ap = MODEL.aufsicht(d);
    h += UI.q('Aufsichts- und Begleitpersonen im Antrag', 'Kennzeichen „externe Begleitperson“ und „keine Zahlungsaussetzung“ werden im Schritt „Begleitung“ gesetzt.', ap.length ? `<div class="tbl-wrap"><table><thead><tr><th>Person</th><th>Rolle</th><th>Zahlungsaussetzung</th></tr></thead><tbody>${ap.map(p => `<tr><td>${esc(MODEL.anredeName(p))}</td><td>${p.bp ? 'Begleitperson (BP)' : 'Aufsichtsperson (AP)'}</td><td>${p.keineAussetzung ? '<span class="badge warn">nein – zahlt selbst</span>' : '<span class="badge ok">beantragt</span>'}</td></tr>`).join('')}</tbody></table></div>` : UI.msg('warn', 'Noch keine Personen im Schritt „Begleitung“.'));
    const ta = V('GenehmigungDR', 'L39');
    h += `<div class="grid g3" style="gap:16px;margin:14px 0"><div class="card kpi"><div class="l">Tage</div><div class="v">${fmtLive(V('GenehmigungDR', 'I11'), 'int')}</div></div><div class="card kpi"><div class="l">Kosten je Lehrkraft (Schätzung)</div><div class="v">${eur(ta)}</div><div class="d">Fahrt, Nebenkosten, Tagegeld, Übernachtung</div></div><div class="card kpi"><div class="l">Art im Antrag</div><div class="v" style="font-size:16px">${esc(['A7', 'A8', 'A9', 'G7', 'G8', 'G9'].map(r => V('GenehmigungDR', r) === 'X' ? { A7: 'Studienfahrt Inland/NL', A8: 'Studienfahrt Ausland', A9: 'Exkursion', G7: 'Schullandheim (Ski)', G8: 'Schüleraustausch', G9: 'sonstige Veranstaltung' }[r] : '').filter(Boolean).join(', ') || '–')}</div></div></div>`;
    h += UI.excel([['GenehmigungDR', 'L17']].filter(() => !['ja', 'nein', ''].includes(VS('GenehmigungDR', 'L17'))));
    h += `<div class="flex" style="margin:8px 0"><button class="btn" data-act="export">${ICON.down}Excel speichern</button><span class="muted small">Blatt „GenehmigungDR“ in Excel ausdrucken.</span></div>`;
    h += UI.todo('genEin', 'Antrag ausgedruckt und mit Vertrag eingereicht') + UI.orig([['B', 32]]) + UI.todo('genKuk', 'Zweite Seite (Zahlungsaussetzung) von allen Lehrkräften unterschrieben') + UI.orig([['B', 33]]);
    return h;
  } },
{ id: 'buc', phase: 2, title: 'Buchung', sub: 'Reise verbindlich buchen',
  status: d => d.done.buch ? 'done' : '',
  render: d => UI.todo('buch', 'Reise und Programmpunkte gebucht', 'Rechtsverbindliche Unterschrift durch die Schulleitung.') + UI.orig([['B', 35, 36]]) +
    UI.todo('anzRU', 'Anzahlung an Reiseunternehmen/Bus angewiesen (Zahlungsziele beachten)') + UI.orig([['B', 38, 39]]) },
{ id: 'ein', phase: 2, title: 'Zahlungseingänge', sub: 'wer hat bezahlt?',
  intro: 'Eingänge laut Kontoauszug eintragen. Ein Tipp auf den Betrag-Knopf trägt die fällige Rate ein.',
  status: d => d.schueler.length && d.schueler.filter(x => x.teilnahme === 'ja' || !x.teilnahme).every(x => ((+x.e1 || 0) + (+x.e2 || 0) + (+x.e3 || 0)) >= (+d.beitrag || 0)) ? 'done' : (d.schueler.some(x => has(x.e1)) ? 'warn' : ''),
  render: d => {
    if (!d.schueler.length) return UI.msg('info', 'Zuerst die Teilnehmerliste anlegen.') + `<button class="btn" data-go="tnl">Zur Teilnehmerliste</button>`;
    const r1 = V('Angaben', 'C21'), r2 = d.raten === 'ja' ? V('Angaben', 'G21') : null, tot = V('Angaben', 'B9');
    const st = d.schueler.map((x, i) => [x, VS('TN-Verw', 'N' + (19 + i))]);
    const cnt = k => st.filter(([x, s]) => s === k && x.teilnahme !== 'Storno' && x.teilnahme !== 'Erstattung').length;
    let h = `<div class="grid g4" style="gap:16px;margin-bottom:14px"><div class="card kpi"><div class="l">vollständig</div><div class="v good">${cnt('ok')}</div></div><div class="card kpi"><div class="l">zu wenig</div><div class="v warnc">${cnt('zu wenig')}</div></div><div class="card kpi"><div class="l">zu viel</div><div class="v bad">${cnt('zu viel')}</div></div><div class="card kpi"><div class="l">Eingänge gesamt</div><div class="v">${UI.live('TN-Verw', 'K12', 'eur')}</div></div></div>`;
    h += `<div class="tbl-wrap"><table><thead><tr><th>Name</th><th>Klasse</th><th class="num">1. Eingang</th>${d.raten === 'ja' ? '<th class="num">2. Eingang</th>' : ''}<th class="num">3. Eingang</th><th>Status</th></tr></thead><tbody>${d.schueler.map((x, i) => {
      const s = st[i][1], storno = x.teilnahme === 'Storno' || x.teilnahme === 'Erstattung';
      const quick = (k, v) => !has(x[k]) && isNum(v) ? `<button class="btn sm" data-act="payQuick" data-i="${i}" data-k="${k}" data-v="${v}" title="Betrag eintragen">${eur(v)}</button>` : '';
      return `<tr${storno ? ' style="opacity:.55"' : ''}><td>${esc(x.name)}, ${esc(x.vorname)}${x.but ? ' <span class="badge">BuT</span>' : ''}${storno ? ` <span class="badge warn">${esc(x.teilnahme)}</span>` : ''}</td><td>${esc(x.klasse)}</td>
      <td class="num"><div class="flex" style="justify-content:flex-end;flex-wrap:nowrap">${quick('e1', r1)}${d.alternativ === 'ja' && d.raten === 'ja' ? quick('e1', tot) : ''}<input type="text" inputmode="decimal" class="num" data-t="num" data-b="schueler.${i}.e1" value="${esc(numDe(x.e1))}"></div></td>
      ${d.raten === 'ja' ? `<td class="num"><div class="flex" style="justify-content:flex-end;flex-wrap:nowrap">${has(x.e1) && x.e1 < tot ? quick('e2', r2) : ''}<input type="text" inputmode="decimal" class="num" data-t="num" data-b="schueler.${i}.e2" value="${esc(numDe(x.e2))}"></div></td>` : ''}
      <td class="num"><input type="text" inputmode="decimal" class="num" data-t="num" data-b="schueler.${i}.e3" value="${esc(numDe(x.e3))}"></td>
      <td>${s ? `<span class="badge ${s === 'ok' ? 'ok' : s === 'zu viel' ? 'bad' : 'warn'}">${esc(s)}</span>` : ''}</td></tr>`; }).join('')}</tbody></table></div>`;
    if (d.raten === 'ja' && d.alternativ === 'ja') h += `<p class="muted small" style="margin-top:8px">Bei Alternativzahlung kann im 1. Eingang auch gleich der Gesamtbetrag von ${eur(tot)} stehen.</p>`;
    h += UI.excel([['TN-Verw', 'W7']]);
    h += UI.todo('zahl1', 'Zahlungseingänge der 1. Rate kontrolliert') + UI.orig([['B', 38]]) + UI.todo('zahl2', 'Zahlungseingänge vollständig kontrolliert, Restzahlung an Reiseunternehmen angewiesen') + UI.orig([['B', 44, 46]]);
    return h;
  } },
{ id: 'eb2', phase: 2, title: 'Elternbrief 2', sub: 'ca. 2 Wochen vorher', skip: d => isTag(d),
  status: d => d.done.eb2 ? 'done' : '',
  render: d => UI.msg('info', 'Etwa zwei Wochen vor der 2. Rate bzw. vor der Fahrt verschicken. Die Reiseleistungen im Text unbedingt prüfen und ergänzen.') +
    UI.letter('Titel', VS('Elternbrief2', 'B3'), 'l2t') + UI.letter('Text', VS('Elternbrief2', 'B5').replace(/:Kostenplan!E6\n/, ':\n'), 'l2b') +
    UI.msg('info', 'Im IServ-Elternbriefmodul: Rückmeldung „Als gelesen markieren“ · unter „Weitere Absender“ das <b>Sekretariat</b> eintragen.') +
    UI.todo('eb2', 'Elternbrief 2 über IServ versendet') + UI.orig([['B', 41, 42]]) },
{ id: 'sto', phase: 2, title: 'Abmeldungen', sub: 'Storno & Erstattung',
  intro: '<b>Erstattung</b>: Die Abmeldung kommt so früh, dass keine Kosten entstehen – der volle Betrag geht zurück. <b>Storno</b>: Es fallen Kosten an, die nicht auf die Gruppe umgelegt werden dürfen (z. B. Bus, gebuchte Eintritte). Vorher unbedingt mit der Fahrtenkoordination sprechen.',
  status: d => d.schueler.filter(x => x.teilnahme === 'Storno').every(x => has(x.stornoKosten) || has(x.stornoRRV)) ? 'done' : 'warn',
  render: d => {
    if (!d.schueler.length) return UI.msg('info', 'Zuerst die Teilnehmerliste anlegen.');
    let h = `<div class="tbl-wrap"><table><thead><tr><th>Name</th><th>Teilnahme</th><th class="num">eingezahlt</th><th class="num">abzgl. RRV</th><th class="num">weitere nicht erstattungsfähige Kosten</th><th class="num">auszuzahlen</th></tr></thead><tbody>`;
    const st = d.schueler.filter(x => x.teilnahme === 'Storno'), er = d.schueler.filter(x => x.teilnahme === 'Erstattung');
    d.schueler.forEach((x, i) => { const sum = (+x.e1 || 0) + (+x.e2 || 0) + (+x.e3 || 0); const si = st.indexOf(x), ei = er.indexOf(x);
      h += `<tr><td>${esc(x.name)}, ${esc(x.vorname)}</td><td>${UI.sel(`schueler.${i}.teilnahme`, [['ja', 'fährt mit'], ['Storno', 'Storno (mit Abzug)'], ['Erstattung', 'Erstattung (ohne Abzug)']], { empty: '–' })}</td><td class="num">${eur(sum)}</td>
      <td class="num">${x.teilnahme === 'Storno' ? UI.num(`schueler.${i}.stornoRRV`) : ''}</td><td class="num">${x.teilnahme === 'Storno' ? UI.num(`schueler.${i}.stornoKosten`) : ''}</td>
      <td class="num">${si >= 0 ? UI.live('Storno', 'G' + (29 + si), 'eur') : ei >= 0 ? UI.live('Storno', 'F' + (11 + ei), 'eur') : ''}</td></tr>`; });
    h += `</tbody></table></div>`;
    if (st.length) h += UI.msg('info', `Nicht erstattungsfähige Kosten aus Stornos insgesamt: <b>${UI.live('Storno', 'F45', 'eur')}</b> – sie fließen in der Abrechnung als Einnahme ein.`);
    h += UI.excel([['TN-Verw', 'O16'], ['Storno', 'K26']]);
    return h;
  } },
// ===== Phase 3: Während der Fahrt =====
{ id: 'dur', phase: 3, title: 'Unterwegs', sub: 'Belege sammeln',
  status: d => d.done.belege ? 'done' : '',
  render: d => UI.todo('belege', 'Alle Belege und Quittungen gesammelt') + UI.orig([['C', 5]]) +
    UI.q('Notizen zur Fahrt', 'Nur für dich, z. B. zusätzliche Ausgaben, die später in die Abrechnung müssen.', `<textarea data-b="notizen" rows="6">${esc(d.notizen)}</textarea>`) },
// ===== Phase 4: Abrechnung =====
{ id: 'ab0', phase: 4, title: 'Vor der Abrechnung', sub: 'Rücksprache & Kontostand',
  status: d => d.done.abRueck && has(d.kontostand) ? 'done' : '',
  render: d => UI.msg('warn', 'Bevor irgendwelche Zusagen zu Storno oder Rückzahlungen gemacht werden, unbedingt Rücksprache mit der Fahrtenkoordination halten.') +
    UI.todo('abRueck', 'Rücksprache gehalten') + UI.orig([['E', 5, 7]]) +
    UI.q('Kontostand des Fahrtenkontos', 'Vor Stornozahlungen und ohne Erstattung der Landesschulbehörde (beim Sekretariat erfragen).', `<div class="row">${UI.f('Kontostand (€)', UI.num('kontostand'))}</div>`) + UI.orig([['E', 9]]) },
{ id: 'ab1', phase: 4, title: 'Tatsächliche Kosten', sub: 'Abrechnung',
  intro: 'Nur für die Personen, die wirklich mitgefahren sind. Die geplanten Werte lassen sich übernehmen und dann an die Rechnungen anpassen.',
  status: d => d.done.abEin ? 'done' : (d.abrAusgaben ? 'warn' : ''),
  render: d => {
    let h = `<div class="flex" style="margin-bottom:10px"><button class="btn" data-act="copyPlan">Werte aus dem Kostenplan übernehmen</button><span class="muted small">${d.abrAusgaben ? 'Achtung: überschreibt die Abrechnungswerte.' : 'Noch nichts eingetragen – es gelten die Planwerte.'}</span></div>`;
    h += UI.q('Wer ist mitgefahren?', `Schüler/innen aus der Teilnehmerliste ohne Storno/Erstattung; Lehrkräfte aus der Begleitung. Leer lassen = automatisch.`, `<div class="row">${UI.f('SuS männlich', `<input type="text" inputmode="decimal" class="num" data-t="num" data-b="abrSusM" value="${esc(numDe(d.abrSusM))}" placeholder="${esc(VS('Abrechnung', 'E9'))}">`)}${UI.f('SuS weiblich', `<input type="text" inputmode="decimal" class="num" data-t="num" data-b="abrSusW" value="${esc(numDe(d.abrSusW))}" placeholder="${esc(VS('Abrechnung', 'F9'))}">`)}${UI.f('Lehrkräfte m', `<input type="text" inputmode="decimal" class="num" data-t="num" data-b="abrLkM" value="${esc(numDe(d.abrLkM))}" placeholder="${esc(VS('Abrechnung', 'E10'))}">`)}${UI.f('Lehrkräfte w', `<input type="text" inputmode="decimal" class="num" data-t="num" data-b="abrLkW" value="${esc(numDe(d.abrLkW))}" placeholder="${esc(VS('Abrechnung', 'F10'))}">`)}</div>`);
    if (!d.abrAusgaben || !d.abrEinnahmen) { if (!d.abrAusgaben) d.abrAusgaben = JSON.parse(JSON.stringify(d.ausgaben)); if (!d.abrEinnahmen) d.abrEinnahmen = JSON.parse(JSON.stringify(d.einnahmen)); dirty(); }
    h += `<h3>Ausgaben laut Rechnungen</h3>` + kostenTabelle('aus', 'abrAusgaben');
    if (d.abrAusgaben.some(x => ['P', 'Fk/Ü', 'Fk/Nk', 'Ü/Nk'].includes(x.art))) h += UI.q('Enthalten die Pauschalen Eintritte?', '', UI.yn('abrEintritte'));
    h += `<h3>Einnahmen (Zuschüsse)</h3>` + kostenTabelle('ein', 'abrEinnahmen');
    h += `<div data-livefn="abrRes">${LIVE.abrRes()}</div>`;
    h += `<div class="flex" style="margin:12px 0"><button class="btn" data-act="export">${ICON.down}Excel speichern</button></div>` + UI.todo('abEin', 'Blätter „Abrechnung“ und „Storno“ mit allen Belegen im Fahrtenordner abgelegt, Mail zur Bearbeitung geschickt') + UI.orig([['E', 11, 12]]) + UI.todo('abGen', 'Abrechnung und ggf. Erstattungen genehmigt') + UI.orig([['E', 14]]);
    return h;
  } },
{ id: 'eb3', phase: 4, title: d => isTag(d) ? 'Elternbrief Abrechnung' : 'Elternbrief 3', sub: 'Rückzahlung oder Nachzahlung', skip: d => isTag(d) && restNull(d),
  status: d => d.done.eb3 ? 'done' : '',
  render: d => {
    const r = V('Abrechnung', 'H43');
    let h = UI.msg(isNum(r) && r < 0 ? 'warn' : 'info', isNum(r) ? (r < 0 ? `Pro Person fehlen <b>${eur(-r)}</b> – der Brief fordert die Nachzahlung an.` : r >= 3 ? `Pro Person bleiben <b>${eur(r)}</b>. Möglich neben der Rückzahlung: <b>${esc(VS('Abrechnung', 'A47'))}</b>.` : `Pro Person bleiben nur <b>${eur(r)}</b> (unter 3 €) – der Betrag geht in den Sozialfonds, wenn die Eltern nicht widersprechen.`) : 'Zuerst die tatsächlichen Kosten eintragen.');
    h += UI.q(isNum(r) && r < 0 ? 'Zahlungsziel für die Nachzahlung' : 'Rückmeldefrist', 'In der Regel 14 Tage nach Versand. Ohne Rückmeldung wird der Betrag gespendet.', `<div class="row">${UI.date('frist3')}${!d.frist3 ? `<button class="btn sm" data-set="frist3" data-val="${addDays(todayIso(), 14)}">in 14 Tagen</button>` : ''}</div>`);
    h += UI.letter('Titel', VS('Elternbrief3', 'B12'), 'l3t') + UI.letter('Text', VS('Elternbrief3', 'B14'), 'l3b');
    h += UI.todo('eb3', 'Elternbrief 3 über IServ versendet') + UI.orig([['E', 16, 18]]);
    return h;
  } },
{ id: 'rue', phase: 4, title: 'Rückmeldungen', sub: 'Rückzahlung oder Spende', skip: d => isTag(d) && restNull(d),
  intro: 'Für jede Schülerin und jeden Schüler festhalten, was mit dem Restbetrag passiert. Wer bis zur Frist nicht antwortet, spendet; bei BuT geht der Betrag an die Stelle zurück, die gezahlt hat.',
  status: d => { const l = MODEL.reisende(d); return l.length && l.every(x => x.rueck) ? 'done' : (l.some(x => x.rueck) ? 'warn' : ''); },
  render: d => {
    const r = V('Abrechnung', 'H43');
    if (!isNum(r) || r <= 0) return UI.msg('info', isNum(r) && r < 0 ? 'Es gibt ein Defizit – keine Rückzahlungen. Die Nachzahlungen bitte wie Zahlungseingänge im Schritt „Zahlungseingänge“ (3. Eingang) eintragen.' : 'Es gibt keinen Restbetrag.');
    const opt = VS('Abrechnung', 'A47');
    let h = `<div class="flex" style="margin-bottom:10px"><button class="btn sm" data-act="setRueckAll" data-mode="but">BuT-Kinder: Rückzahlung</button><button class="btn sm" data-act="setRueckAll" data-mode="rest">Alle ohne Antwort: Spende</button><span class="muted small">Möglich: Rückzahlung oder ${esc(opt)} (${eur(r)} pro Person)</span></div>`;
    h += `<div class="tbl-wrap"><table><thead><tr><th>Name</th><th>Entscheidung</th><th class="num">Teil-Spende</th><th class="num">Betrag</th></tr></thead><tbody>${d.schueler.map((x, i) => { if (x.teilnahme === 'Storno' || x.teilnahme === 'Erstattung') return '';
      const allow = [['voll', 'Rückzahlung']].concat(opt.includes('Voll') || opt.includes('Sozialfonds') ? [['spende', 'Spende']] : []).concat(opt.includes('Teil') ? [['teil', 'Teil-Spende']] : []);
      const nok = VS('TN-Verw', 'N' + (19 + i)) !== 'ok';
      return `<tr><td>${esc(x.name)}, ${esc(x.vorname)}${x.but ? ' <span class="badge">BuT</span>' : ''}${nok ? ' <span class="badge warn">Zahlung unvollständig – kein Betrag</span>' : ''}</td><td>${UI.seg(`schueler.${i}.rueck`, allow)}</td><td class="num">${x.rueck === 'teil' ? UI.num(`schueler.${i}.teilSpende`) : ''}</td><td class="num">${UI.live('TN-Verw', 'P' + (19 + i), 'eur')}</td></tr>`; }).join('')}</tbody></table></div>`;
    h += `<h3>Schlussabwicklung</h3><div class="tbl-wrap"><table><tbody>
      <tr><td>Volle Rückzahlungen</td><td class="num">${fmtLive(V('Schlussabwicklung', 'D17'), 'int')} SuS</td><td class="num">${UI.live('Schlussabwicklung', 'F17', 'eur')}</td></tr>
      <tr><td>Teil-Rückzahlungen</td><td class="num">${fmtLive(V('Schlussabwicklung', 'D18'), 'int')} SuS</td><td class="num">${UI.live('Schlussabwicklung', 'F18', 'eur')}</td></tr>
      <tr><td>Teil-Spenden</td><td></td><td class="num">${UI.live('Schlussabwicklung', 'F19', 'eur')}</td></tr>
      <tr><td>Voll-Spenden</td><td class="num">${fmtLive(V('Schlussabwicklung', 'D20'), 'int')} SuS</td><td class="num">${UI.live('Schlussabwicklung', 'F20', 'eur')}</td></tr>
      <tr><td>nicht auszahlbarer Überschuss</td><td></td><td class="num">${UI.live('Schlussabwicklung', 'F21', 'eur')}</td></tr>
      <tr><td>nicht auszahlbare Erstattungen (Zahlungsaussetzung Lehrkräfte)</td><td></td><td class="num">${UI.live('Schlussabwicklung', 'F22', 'eur')}</td></tr>
      <tr class="sum"><td>Kontenrest</td><td></td><td class="num">${UI.live('Schlussabwicklung', 'F23', 'eur')}</td></tr></tbody></table></div>`;
    h += UI.q('Mittel auf dem Fahrtenkonto nach Storno', 'Leer = Kontostand aus „Vor der Abrechnung“.', `<input type="text" inputmode="decimal" class="num" data-t="num" data-b="mittel" value="${esc(numDe(d.mittel))}" placeholder="${esc(numDe(d.kontostand))}">`);
    h += UI.excel([['Schlussabwicklung', 'D16'], ['Schlussabwicklung', 'D23'], ['TN-Verw', 'W12']]);
    h += UI.todo('rueckOk', 'Rückmeldungen der Eltern vollständig erfasst') + UI.orig([['E', 20]]);
    return h;
  } },
{ id: 'rkr', phase: 4, title: 'Reisekosten', sub: 'RKR & Sammelabrechnung',
  intro: 'Für jede Lehrkraft ist eine eigene Reisekostenrechnung abzugeben. Die persönlichen Angaben bleiben nur auf diesem Gerät.',
  status: d => d.done.rkr ? 'done' : '',
  render: d => {
    const ap = MODEL.aufsicht(d); if (!ap.length) return UI.msg('info', 'Zuerst im Schritt „Begleitung“ die Lehrkräfte eintragen.');
    if (MODEL.lkFrei(d)) return UI.msg('ok', 'Die Lehrkräfte fahren kostenlos mit und verzichten auf die Reisekostenvergütung – eine Reisekostenrechnung ist nicht nötig.') + UI.todo('rkr', 'Erledigt (keine Reisekostenrechnung)');
    if (!d.rkrPerson || !pers(d.rkrPerson)) d.rkrPerson = ap[0].id;
    const i = d.personen.indexOf(pers(d.rkrPerson)), p = d.personen[i], b = `personen.${i}.rkr`;
    let h = UI.q('Für wen?', '', UI.chips('rkrPerson', ap.map(x => [x.id, MODEL.anredeName(x)])));
    h += UI.q('Persönliche Angaben', '', `<div class="row">${UI.f('Amtsbezeichnung', `<input type="text" class="w-s" data-b="${b}.amt" value="${esc(p.rkr.amt || '')}" placeholder="StR">`)}${UI.f('E-Mail', `<input type="email" class="w-m" data-b="${b}.email" value="${esc(p.rkr.email || '')}">`)}${UI.f('Telefon', `<input type="tel" class="w-m" data-b="${b}.tel" value="${esc(p.rkr.tel || '')}">`)}</div>
      <div class="row" style="margin-top:8px">${UI.f('Anschrift', `<input type="text" class="w-l" data-b="${b}.anschrift" value="${esc(p.rkr.anschrift || '')}">`)}</div>
      <div class="row" style="margin-top:8px">${UI.f('IBAN', `<input type="text" class="w-l" data-b="${b}.iban" value="${esc(p.rkr.iban || '')}" autocomplete="off">`)}${UI.f('BIC', `<input type="text" class="w-m" data-b="${b}.bic" value="${esc(p.rkr.bic || '')}" autocomplete="off">`)}${UI.f('Kreditinstitut', `<input type="text" class="w-m" data-b="${b}.bank" value="${esc(p.rkr.bank || '')}">`)}</div>
      <div style="margin-top:8px">${UI.bool(`personen.${i}.trennungsgeld`, 'Zum Zeitpunkt der Dienstreise erhielt ich Trennungsgeld')}</div>`);
    h += UI.q('Angaben zur Dienstreise (für alle gleich)', '', `<div class="row">${UI.f('Genehmigung der Dienstreise vom', UI.date('genehmigtAm'))}${UI.f('Ort, Datum (Unterschrift)', UI.text('rkrOrtDatum', { cls: 'w-m', ph: (VS('SammelAbr', 'D5').trim().replace(/,$/, '') || 'Ort') + ', ' + fmtDate(todayIso()) }))}</div>` +
      (d.land && d.land !== 'Inland' ? `<div class="row" style="margin-top:8px">${UI.f('Grenzübergang Hinfahrt (Ort)', UI.text('grenzeHinOrt', { cls: 'w-m' }))}${UI.f('Grenzübertritt (Datum, Uhrzeit)', UI.text('grenzeHinZeit', { cls: 'w-m' }))}</div><div class="row" style="margin-top:8px">${UI.f('Grenzübergang Rückfahrt (Ort)', UI.text('grenzeRueckOrt', { cls: 'w-m' }))}${UI.f('Grenzübertritt (Datum, Uhrzeit)', UI.text('grenzeRueckZeit', { cls: 'w-m' }))}</div>` : '') +
      `<div style="margin-top:8px">${UI.bool('verzicht', 'Verzichtserklärung auf Reisekostenvergütung liegt vor')}</div>`);
    h += UI.msg('info', `Grund der RKR: <b>${esc(VS('RKR', 'AT6'))}</b> · Reiseweg: ${esc(VS('RKR', 'AT8'))}<br>Fahrtkosten, Nebenkosten, Tagegeld und Übernachtungsgeld berechnet die Datei. Voraussichtliche Erstattung: <b>${eur(V('RKR', 'AG53'))}</b>`);
    h += UI.excel([['RKR', 'AK26'], ['RKR', 'AK28'], ['RKR', 'AK30'], ['RKR', 'AK35'], ['RKR', 'AK38'], ['RKR', 'AK42']].filter(([s, r]) => !/^Alle Pflichtfelder/.test(VS(s, r))));
    h += `<div class="flex" style="margin:12px 0">${ap.map(x => `<button class="btn" data-act="exportRKR" data-id="${x.id}">${ICON.down}RKR ${esc(x.nachname)}</button>`).join('')}</div><p class="muted small just">Jede RKR wird als eigene Kopie der Datei gespeichert (Blatt „RKR“ für diese Person ausgefüllt). Die Sammelabrechnung übernimmt Namen und Beträge automatisch, wenn alle Lehrkräfte gleiche Daten haben.</p>`;
    h += UI.todo('rkr', 'Reisekostenrechnungen und Sammelabrechnung ausgefüllt und abgegeben') + UI.orig([['E', 22, 23]]) + UI.msg('warn', esc(checklistText([['E', 24, 27]])));
    return h;
  } },
{ id: 'abs', phase: 4, title: 'Abschluss', sub: 'Erstattung RLSB, Datei senden',
  status: d => d.done.fertig ? 'done' : '',
  render: d => {
    const ap = MODEL.aufsicht(d);
    let h = UI.q('Erstattung der Landesschulbehörde (RLSB) je Lehrkraft', 'Wenn die Erstattung eingegangen ist, wird sie mit dem noch zu zahlenden Teilnahmebeitrag verrechnet (Zahlungsaussetzung).', `<div class="tbl-wrap"><table><thead><tr><th>Person</th><th class="num">Erstattung RLSB</th></tr></thead><tbody>${ap.map(p => `<tr><td>${esc(MODEL.anredeName(p))}</td><td class="num">${UI.num(`personen.${d.personen.indexOf(p)}.rlsb`)}</td></tr>`).join('')}</tbody></table></div>`);
    h += UI.q('Zahlungsziel bei Nachforderung', '', UI.date('zahlungszielLk')) + UI.excel([['Schlussabwicklung', 'O24']].filter(() => ap.some(p => has(p.rlsb))));
    ap.filter(p => has(p.rlsb)).forEach((p, k) => { h += UI.letter('Mailtext ' + esc(MODEL.anredeName(p)), VS('Schlussabwicklung', 'K' + (27 + k)), 'mt' + k); });
    h += `<div class="flex" style="margin:16px 0"><button class="btn primary" data-act="export">${ICON.down}Excel speichern</button><button class="btn" data-act="backup">Sicherung (.fahrt) speichern</button></div>`;
    h += UI.todo('schluss', 'Schlussabwicklung vollständig und mit allen Unterlagen abgegeben') + UI.orig([['E', 30, 31]]) + UI.todo('fertig', 'Datei an die Fahrtenkoordination gesendet') + UI.orig([['E', 33]]);
    return h;
  } },
];

// ---------- Live-Bereiche ----------
LIVE.restMsg = () => { const d = P(), r = V('Kostenplan', 'H43'); if (!has(d.beitrag) || !isNum(r)) return ''; const t = V('Kostenplan', 'G43');
  return r < 0 ? UI.msg('bad', `Fehlbetrag: Der Beitrag deckt die Kosten nicht – es fehlen ${eur(-r)} pro Person (${eur(t)} insgesamt).`) : r < 5 ? UI.msg('warn', `Restbetrag nur ${eur(r)} pro Person – empfohlen sind ca. 5 bis 15 € Puffer.`) : r > 15 ? UI.msg('warn', `Restbetrag ${eur(r)} pro Person – das ist mehr als der empfohlene Puffer von 5 bis 15 €.`) : UI.msg('ok', `Restbetrag ${eur(r)} pro Person (${eur(t)} insgesamt) – passt.`); };
LIVE.rates = () => { const d = P(); if (!has(d.beitrag)) return UI.msg('warn', 'Zuerst den Teilnahmebeitrag festlegen.');
  if (d.raten !== 'ja') return d.raten ? UI.msg('info', `Gesamtbetrag: <b>${eur(V('Angaben', 'B9'))}</b>`) : '';
  const a = V('Angaben', 'C21'), b = V('Angaben', 'G21'); return UI.msg('info', `${esc(VS('Angaben', 'A21'))}: 1. Rate <b>${eur(a)}</b> · 2. Rate <b>${eur(b)}</b> · zusammen ${eur(V('Angaben', 'B9'))}`) + UI.excel([['Angaben', 'B15']]); };
LIVE.abrRes = () => { const r = V('Abrechnung', 'H43'); if (!isNum(r)) return '';
  return `<div class="grid g3" style="gap:16px;margin-top:16px"><div class="card kpi"><div class="l">Kosten pro Person</div><div class="v">${eur(V('Abrechnung', 'H42'))}</div><div class="d">Beitrag ${eur(V('Abrechnung', 'E13'))}</div></div>
    <div class="card kpi"><div class="l">${r < 0 ? 'Fehlbetrag' : 'Restbetrag'} pro Person</div><div class="v ${r < 0 ? 'bad' : 'good'}">${eur(Math.abs(r))}</div><div class="d">${esc(VS('Abrechnung', 'A43'))}</div></div>
    <div class="card kpi"><div class="l">Kontenrest</div><div class="v">${eur(V('Abrechnung', 'H47'))}</div><div class="d">für Rückzahlungen benötigt: ${eur(V('Abrechnung', 'H45'))}</div></div></div>`; };

// ---------- Übersicht ----------
function renderCockpit() {
  const d = P(), next = VSTEPS(d).find(s => status(s) !== 'done');
  const k = V('Kostenplan', 'H42'), r = V('Kostenplan', 'H43'), n = V('Kostenplan', 'H9');
  const zahl = d.schueler.length ? d.schueler.filter((x, i) => x.teilnahme !== 'Storno' && x.teilnahme !== 'Erstattung' && VS('TN-Verw', 'N' + (19 + i)) === 'ok').length : null;
  let h = `<div class="grid g2" style="margin-bottom:24px">`;
  h += next ? `<div class="card next"><div class="muted small">Als Nächstes</div><h2 style="margin:4px 0">${esc(stTitle(next))}</h2><p class="muted">${['', 'Planung', 'Anmeldung & Zahlungen', 'Während der Fahrt', 'Abrechnung'][next.phase]} · ${esc(typeof next.sub === 'function' ? next.sub(d) : (next.sub || ''))}</p><button class="btn primary" data-go="${next.id}">Weitermachen${ICON.right}</button></div>`
    : `<div class="card next"><h2>Alles erledigt</h2><p class="muted">Alle Schritte sind abgehakt.</p></div>`;
  h += `<div class="card"><div class="muted small">Fahrt</div><div class="flex" style="flex-wrap:nowrap;gap:6px"><h2 style="margin:4px 0">${esc(tripName(CUR.trip))}</h2><button class="x" data-act="rename" title="Umbenennen" aria-label="Fahrt umbenennen" style="font-size:0;padding:6px"><svg class="hi" style="width:17px;height:17px" viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg></button></div><p class="muted small">${d.von ? fmtDate(d.von) + (d.bis && d.bis !== d.von ? ' – ' + fmtDate(d.bis) : '') : 'Datum offen'}${d.klassen ? ' · ' + esc(d.klassen) : ''}${MODEL.verantwortlich(d) ? ' · ' + esc(fullName(MODEL.verantwortlich(d))) : ''}</p>
    <div class="flex"><button class="btn sm" data-act="export">${ICON.down}Excel speichern</button><button class="btn sm" data-act="backup">Sicherung (.fahrt)</button><button class="btn sm" data-act="reimport">${ICON.up}Excel-Datei neu einlesen</button></div>
    <p class="muted tiny" style="margin:8px 0 0">Datei: ${esc(CUR.trip.fileName || '–')}${d.done.lastExport ? ' · zuletzt gespeichert ' + fmtDate(d.done.lastExport) : ' · noch nicht gespeichert'}</p></div></div>`;
  h += `<div class="grid g4" style="margin-bottom:24px;gap:16px">
    <div class="card kpi"><div class="l">Teilnehmende (geplant)</div><div class="v">${fmtLive(n, 'int')}</div><div class="d">${d.schueler.length ? d.schueler.length + ' in der Liste' : 'Liste noch leer'}</div></div>
    <div class="card kpi"><div class="l">Reisekosten pro Person</div><div class="v">${eur(k)}</div><div class="d">Beitrag ${eur(d.beitrag)}</div></div>
    <div class="card kpi"><div class="l">${isNum(r) && r < 0 ? 'Fehlbetrag' : 'Puffer'} pro Person</div><div class="v ${isNum(r) && r < 0 ? 'bad' : ''}">${has(d.beitrag) ? eur(r) : '–'}</div><div class="d">empfohlen 5–15 €</div></div>
    <div class="card kpi"><div class="l">Zahlungen vollständig</div><div class="v">${zahl == null ? '–' : zahl + ' / ' + d.schueler.filter(x => x.teilnahme !== 'Storno' && x.teilnahme !== 'Erstattung').length}</div><div class="d">${d.raten === 'ja' ? 'in zwei Raten' : 'Gesamtbetrag'}</div></div></div>`;
  h += `<div class="grid g4" style="gap:16px">${[1, 2, 3, 4].map(ph => { const list = VSTEPS(d).filter(s => s.phase === ph);
    return `<div class="card"><div class="flex" style="justify-content:space-between"><h2 style="margin:0">${['', 'Planung', 'Anmeldung & Zahlungen', 'Während der Fahrt', 'Abrechnung'][ph]}</h2><span class="muted small">${list.filter(s => status(s) === 'done').length}/${list.length}</span></div>
      <div style="margin-top:8px">${list.map(s => { const st = status(s); return `<button class="btn ghost" style="width:100%;justify-content:flex-start;height:34px;padding:0 4px;color:var(--ink)" data-go="${s.id}"><span class="sdot ${st}" style="width:18px;height:18px;font-size:10px">${st === 'done' ? '✓' : ''}</span>${esc(stTitle(s))}</button>`; }).join('')}</div></div>`; }).join('')}</div>`;
  const warn = [];
  [['Kostenplan', 'H7', v => v === 'FALSCH' ? 'Das Datum im Kostenplan ist ungültig (Ende vor Beginn).' : ''], ['Angaben', 'G7'], ['Angaben', 'G17'], ['Angaben', 'G20'], ['Angaben', 'E13'], ['TN-Verw', 'W7'], ['TN-Verw', 'O16']].forEach(([s, r, f]) => { const v = VS(s, r); const t = f ? f(v) : v; if (t && !(r === 'G17' && !d.ziel1) && !(r === 'G20' && !d.raten)) warn.push(t); });
  if (warn.length) h += `<div class="card" style="margin-top:24px"><h2>Hinweise aus der Excel-Datei</h2>${warn.map(w => UI.msg('warn', esc(w))).join('')}</div>`;
  return h;
}

// ---------- Einverständniserklärung drucken ----------
function printErklaerung() {
  const E = r => VS('ErklärungELT', r);
  const line = (cap) => `<div class="pl"></div>${cap ? `<div class="plc">${esc(cap)}</div>` : ''}`;
  const h = `<div class="pg"><div class="ph"><b>${esc(E('A1'))}</b><br>${esc(E('A2'))}<br>${esc(E('A3'))}<br>${esc(E('A4'))}<br>${esc(E('A5'))}</div>
    <div class="pt">${esc(E('A7'))}</div><div class="pt2">${esc(E('A8'))}</div><div class="pt2">${esc(E('A9'))}</div>
    <div>${esc(E('A11'))}</div>${line(E('C12'))}<div style="margin-top:8px">${esc(E('A14'))}</div>${line('')}
    <div style="margin-top:8px">${esc(E('A16'))}</div>${line(E('F17'))}<div>${esc(E('A19'))}</div>${line('')}
    <p class="pj">${esc(E('A21'))}</p>
    <div class="ps">${esc(E('A23'))}</div><div class="p2"><div>${esc(E('A25'))}${line(E('C26'))}</div><div>${esc(E('F25'))}${line(E('H26'))}</div></div>
    <div class="ps">${esc(E('A28'))}</div><p class="pj">${esc(E('A30'))}</p>
    <div class="ps">${esc(E('A34'))}</div><div>${esc(E('A36'))}<br>${esc(E('A37'))}<br>${esc(E('A38'))}</div><p class="pj" style="margin-top:6px"><b>${esc(E('A40'))}</b>${E('A41') ? '<br><b>' + esc(E('A41')) + '</b>' : ''}</p>${E('A43') ? `<p class="pj">${esc(E('A43'))}</p>` : ''}
    <div class="pfoot">${esc(E('A44'))}</div></div>
    <div class="pg"><div class="ps">${esc(E('A45'))}</div>
    <div class="pbox"><i></i><span>${esc(E('B47'))}</span></div><div class="pbox"><i></i><span>${esc(E('B48'))}</span></div>${line('')}${line('')}<div class="pbox"><i></i><span>${esc(E('B49'))}</span></div>${line('')}${line('')}<p><b>${esc(E('B54'))}</b></p>
    <div>${esc(E('A56'))}</div>${line('')}
    <div class="ps">${esc(E('A58'))}</div>${['60', '61', '62'].map(r => `<div class="pbox" style="justify-content:space-between"><span>${esc(E('A' + r))}</span><span><i></i> ja &nbsp; <i></i> nein</span></div>`).join('')}
    <div class="ps">${esc(E('A64'))}</div><p class="pj">${esc(E('A66'))}\n${esc(E('A67'))}</p>
    <div class="p2" style="margin-top:18px"><div>${line(E('A68'))}</div><div></div></div>
    <div class="p2" style="margin-top:18px"><div>${line(E('A71'))}</div><div>${line(E('G71'))}</div></div>
    <div class="pfoot">${esc(E('A72'))}</div></div>`;
  $('#print').innerHTML = h; setTimeout(() => window.print(), 50);
}

// ---------- Start ----------
bindMain();
renderHome();
if (location.protocol.startsWith('http') && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
