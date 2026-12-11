// ---------- Backup aller Fahrten (wie im Classroom-Manager: „Backup“ → Jetzt sichern / Öffnen …) ----------
const BACKUP_KEY = 'fahrten-manager-last-backup';
const b64of = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const bufOf = b64 => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
async function backupAll() {
  if (CUR) await saveTrip();
  const trips = await DB.all('trips'), out = [];
  for (const t of trips) { const f = await DB.get('files', t.id); out.push({ trip: t, file: f ? b64of(f) : null, view: f ? await tripView(t, f) : null }); }
  const vorlage = await DB.get('files', 'vorlage');
  const data = { app: 'Fahrten-Manager', v: 2, saved: new Date().toISOString(), version: VERSION_FALLBACK, trips: out, vorlage: vorlage ? b64of(vorlage) : null, settings: STORE.settings() };
  const now = new Date(), pad = x => String(x).padStart(2, '0'), stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}-${pad(now.getMinutes())}`;
  download(backupHtml(data), `Fahrten-Manager-${stamp}.html`, 'text/html');
  lsSet(BACKUP_KEY, String(Date.now())); backupState(); toast(`Backup gespeichert (${out.length} ${out.length === 1 ? 'Fahrt' : 'Fahrten'})`);
}
// Lesbare Zusammenfassung je Fahrt für die HTML-Ansicht (wird beim Sichern mit den Formeln der Datei berechnet)
async function tripView(t, buf) {
  const d = Object.assign(MODEL.blank(), t.d), v = { name: tripName(t), kpi: {}, steps: [], letter: null, status: [] };
  try {
    const book = await XL.load(buf), c = MODEL.calc(book, d), g = (sh, r) => { const x = c.v(sh, r); return x instanceof FX.Err ? null : x; };
    const abr = !!(d.abrAusgaben || d.kontostand != null);
    v.kpi = { n: g('Kostenplan', 'H9'), kosten: g('Kostenplan', 'H42'), rest: g('Kostenplan', 'H43'), ausgaben: g('Kostenplan', 'G41'), zuschuesse: g('Kostenplan', 'L46') * (g('Kostenplan', 'H9') || 0) || null,
      r1: g('Angaben', 'C21'), r2: d.raten === 'ja' ? g('Angaben', 'G21') : null, eingang: g('TN-Verw', 'K12'),
      abrKosten: abr ? g('Abrechnung', 'H42') : null, abrRest: abr ? g('Abrechnung', 'H43') : null };
    v.status = d.schueler.map((x, i) => String(g('TN-Verw', 'N' + (19 + i)) || ''));
    const t1 = g('Elternbrief1', 'B4'), b1 = g('Elternbrief1', 'B6'); if (b1 && !g('Elternbrief1', 'E1')) v.letter = { title: String(t1 || ''), text: String(b1) };
  } catch (e) {}
  const saved = CUR, savedC = CALC; CUR = { trip: { d }, book: null };
  v.steps = STEPS.filter(s => !(s.skip && s.skip(d))).map(s => { let st = ''; try { st = s.status ? s.status(d) : ''; } catch (e) {} return { phase: s.phase, title: typeof s.title === 'function' ? s.title(d) : s.title, st }; });
  CUR = saved; CALC = savedC;
  return v;
}

// Backup als HTML-Datei (wie im Classroom-Manager): Daten in <script id="fmbk" type="application/json">.
// Finder-Vorschau (ohne Skripte): kurze Übersicht ohne Namen. Im Browser: alle Angaben je Fahrt – Kennzahlen, Fortschritt, Eckdaten, Kosten, Teilnehmerliste, Elternbrief.
function backupHtml(data) {
  const H = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const dt = iso => iso ? iso.split('-').reverse().join('.') : '';
  const rows = data.trips.map(x => { const d = x.trip.d || {}; return `<tr><td><b>${H((x.view && x.view.name) || tripName(x.trip))}</b></td><td>${H(dt(d.von))}${d.bis && d.bis !== d.von ? ' – ' + H(dt(d.bis)) : ''}</td><td>${H(d.klassen || '')}</td><td class="r">${(d.schueler || []).length || '–'}</td></tr>`; }).join('');
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  const viewer = function () {
    const j = JSON.parse(document.getElementById('fmbk').textContent);
    const H = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const num = v => typeof v === 'number' && isFinite(v);
    const eur = v => num(v) ? v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €' : '–', dt = iso => iso ? iso.split('-').reverse().join('.') : '–';
    const sum = x => (+x.e1 || 0) + (+x.e2 || 0) + (+x.e3 || 0);
    const PH = ['', 'Planung', 'Anmeldung & Zahlungen', 'Während der Fahrt', 'Abrechnung'];
    const KA = { Fk: 'Fahrtkosten', 'Ü': 'Übernachtung', Nk: 'Nebenkosten', RRV: 'Reiserücktrittsvers.', P: 'Pauschalreise', 'Fk/Ü': 'Pauschale Fk/Ü', 'Fk/Nk': 'Pauschale Fk/Nk', 'Ü/Nk': 'Pauschale Ü/Nk' };
    const dl = rows => `<dl>${rows.filter(r => r[1] != null && r[1] !== '').map(([k, v]) => `<dt>${H(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;
    let cur = 0;
    function trip(i) {
      const x = j.trips[i], t = x.trip, d = t.d || {}, v = x.view || { kpi: {}, steps: [], status: [] }, k = v.kpi || {}, sus = d.schueler || [], P = d.personen || [];
      const pers = id => P.find(p => p.id === id), pn = p => p ? [p.anrede, p.titel, p.vorname, p.nachname].filter(Boolean).join(' ') : '';
      const reis = sus.filter(s => s.teilnahme !== 'Storno' && s.teilnahme !== 'Erstattung');
      const ok = v.status.filter((s, n) => s === 'ok' && sus[n] && sus[n].teilnahme !== 'Storno' && sus[n].teilnahme !== 'Erstattung').length;
      let h = `<div class="k">${H(d.art || 'Fahrt')}${d.klassen ? ' · ' + H(d.klassen) : ''}</div><h1>${H(v.name || t.fileName)}</h1><p class="sub">${H(dt(d.von))}${d.bis && d.bis !== d.von ? ' – ' + H(dt(d.bis)) : ''} · Datei: ${H(t.fileName || '–')} · zuletzt geändert ${new Date(t.updated || t.created).toLocaleString('de-DE')}</p>`;
      h += `<div class="cards"><div class="c"><span>Teilnehmende (geplant)</span><b>${num(k.n) ? k.n : '–'}</b><small>${sus.length} in der Liste</small></div>
        <div class="c"><span>Reisekosten pro Person</span><b>${eur(k.kosten)}</b><small>Beitrag ${eur(d.beitrag)}</small></div>
        <div class="c"><span>${num(k.rest) && k.rest < 0 ? 'Fehlbetrag' : 'Puffer'} pro Person</span><b class="${num(k.rest) && k.rest < 0 ? 'bad' : ''}">${eur(k.rest)}</b><small>Ausgaben ${eur(k.ausgaben)}</small></div>
        <div class="c"><span>Zahlungen vollständig</span><b>${sus.length ? ok + ' / ' + reis.length : '–'}</b><small>Eingänge ${eur(k.eingang)}</small></div></div>`;
      if (num(k.abrKosten)) h += `<div class="box"><h3>Abrechnung</h3>${dl([['Kosten pro Person (tatsächlich)', eur(k.abrKosten)], [k.abrRest < 0 ? 'Fehlbetrag pro Person' : 'Restbetrag pro Person', eur(Math.abs(k.abrRest))], ['Kontostand', eur(d.kontostand)]])}</div>`;
      h += `<div class="box"><h3>Fortschritt</h3><div class="ph">${[1, 2, 3, 4].map(ph => { const l = v.steps.filter(s => s.phase === ph); return `<div><b>${PH[ph]}</b> <span class="m">${l.filter(s => s.st === 'done').length}/${l.length}</span>${l.map(s => `<div class="st"><i class="${s.st}">${s.st === 'done' ? '✓' : ''}</i>${H(s.title)}</div>`).join('')}</div>`; }).join('')}</div></div>`;
      const ort = [d.praep, d.ziel].filter(Boolean).join(' ');
      h += `<div class="two"><div class="box"><h3>Eckdaten</h3>${dl([['Art', H(d.art)], ['Ziel', H(ort)], ['Datum', H(dt(d.von)) + (d.bis && d.bis !== d.von ? ' – ' + H(dt(d.bis)) : '')], ['Inland/Ausland', H(d.land)], ['Klassen/Kurse', H(d.klassen)], ['Teilnahmebeitrag', eur(d.beitrag)], ['Zahlung', d.raten === 'ja' ? `1. Rate ${eur(k.r1)} bis ${H(dt(d.ziel1))}<br>2. Rate ${eur(k.r2)} bis ${H(dt(d.ziel2))}` : d.ziel1 ? `${eur(d.beitrag)} bis ${H(dt(d.ziel1))}` : ''], ['Reiserücktrittsversicherung', H(d.rrv)], ['Lehrkräfte zahlen', d.lkZahlen === 'nein' ? 'nein – fahren kostenlos mit' : d.lkZahlen === 'ja' ? 'ja (Zahlungsaussetzung)' : '']])}</div>
        <div class="box"><h3>Organisation</h3>${dl([['Organisation', H(d.orga)], ['Reiseunternehmen', H(d.anbieter)], ['Beförderung', H(d.befoerderung)], ['Unterkunft', H([d.unterkunftArt, d.unterkunftName, d.stadtteil].filter(Boolean).join(' · '))], ['Verpflegung', H(d.verpflegung)], ['Eintritte enthalten', H(d.eintrittLeistung)], ['Ausweis', H(d.ausweis)], ['Fahrrad / Schwimmen', H([d.fahrrad, d.schwimmen].filter(Boolean).join(' / '))], ['Beginn / Ende', H([d.zeitBeginn, d.zeitEnde].filter(Boolean).join(' – '))]])}</div></div>`;
      const gr = (d.gruppen || []).map(g => `<tr><td>${H(g.klasse)}</td><td>${H(pn(pers(g.lk1)))}</td><td>${H(pn(pers(g.lk2)))}</td></tr>`).join('');
      if (gr) h += `<div class="box"><h3>Begleitung</h3><table><tr><th>Klasse/Kurs</th><th>verantwortlich</th><th>2. Lehrkraft/Begleitperson</th></tr>${gr}</table></div>`;
      const kt = (list, aus) => (list || []).length ? `<table><tr><th>${aus ? 'Ausgabe' : 'Einnahme'}</th><th>${aus ? 'Art' : 'Zuschuss'}</th><th class="r">Gruppe</th><th class="r">pro SuS</th><th class="r">pro Lk</th></tr>${list.map(r => `<tr><td>${H(r.text)}</td><td>${H(aus ? (KA[r.art] || r.art) : r.zuschuss)}</td><td class="r">${num(r.gruppe) ? eur(r.gruppe) : ''}</td><td class="r">${num(r.sus) ? eur(r.sus) : ''}</td><td class="r">${num(r.lk) ? eur(r.lk) : ''}</td></tr>`).join('')}</table>` : '<p class="m">–</p>';
      h += `<div class="box"><h3>Kosten (Kostenplan)</h3>${kt(d.ausgaben, true)}<h4>Einnahmen / Zuschüsse</h4>${kt(d.einnahmen, false)}</div>`;
      if (d.abrAusgaben) h += `<div class="box"><h3>Kosten (Abrechnung)</h3>${kt(d.abrAusgaben, true)}<h4>Einnahmen / Zuschüsse</h4>${kt(d.abrEinnahmen, false)}</div>`;
      if (sus.length) { const kl = [...new Set(sus.map(s => s.klasse || ''))].sort();
        h += `<div class="box"><h3>Teilnehmerliste <span class="m">${sus.length} · ${sus.filter(s => s.geschlecht === 'weiblich').length} w, ${sus.filter(s => s.geschlecht === 'männlich').length} m</span></h3>
          <div class="fl"><input type="search" id="q" placeholder="Name suchen …"><select id="kl"><option value="">alle Klassen</option>${kl.map(c => `<option>${H(c)}</option>`).join('')}</select></div>
          <table id="tn"><tr><th>Name</th><th>Klasse</th><th>Teilnahme</th><th class="r">eingezahlt</th><th>Status</th><th>Rückmeldung</th></tr>${sus.map((s, n) => { const st = v.status[n] || ''; return `<tr data-k="${H(s.klasse)}" data-n="${H((s.name + ' ' + s.vorname).toLowerCase())}"><td>${H(s.name)}, ${H(s.vorname)}${s.but ? ' <span class="tag">BuT</span>' : ''}</td><td>${H(s.klasse)}</td><td>${H(s.teilnahme || 'ja')}</td><td class="r">${eur(sum(s))}</td><td>${st ? `<span class="tag ${st === 'ok' ? 'g' : 'o'}">${H(st)}</span>` : ''}</td><td>${H({ voll: 'Rückzahlung', spende: 'Spende', teil: 'Teil-Spende ' + eur(s.teilSpende) }[s.rueck] || '')}</td></tr>`; }).join('')}</table></div>`; }
      if (v.letter) h += `<details class="box"><summary><b>Elternbrief ${d.art === 'Exkursion' ? 'Anmeldung' : '1'}</b> <span class="m">${H(v.letter.title)}</span></summary><pre>${H(v.letter.text)}</pre></details>`;
      if (d.notizen) h += `<div class="box"><h3>Notizen</h3><pre>${H(d.notizen)}</pre></div>`;
      document.getElementById('main').innerHTML = h;
      const q = document.getElementById('q'), kl = document.getElementById('kl');
      if (q) { const f = () => { const a = q.value.trim().toLowerCase(), b = kl.value; document.querySelectorAll('#tn tr[data-n]').forEach(r => { r.hidden = (a && !r.dataset.n.includes(a)) || (b && r.dataset.k !== b); }); }; q.oninput = f; kl.onchange = f; }
      document.querySelectorAll('.side button').forEach((b, n) => b.classList.toggle('on', n === i)); cur = i; scrollTo(0, 0);
    }
    document.getElementById('ql').hidden = true;
    document.getElementById('app').hidden = false;
    const side = document.querySelector('.side');
    side.innerHTML = '<div class="h">Fahrten</div>' + j.trips.map((x, i) => { const d = x.trip.d || {}; return `<button type="button"><b>${H((x.view && x.view.name) || x.trip.fileName)}</b><small>${H(dt(d.von))}${d.klassen ? ' · ' + H(d.klassen) : ''}</small></button>`; }).join('');
    side.querySelectorAll('button').forEach((b, i) => b.onclick = () => trip(i));
    if (j.trips.length) trip(0);
  };
  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fahrten-Manager – Backup</title><style>
*{box-sizing:border-box}body{margin:0;font:14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#243247;background:#eef2f7}
.w{max-width:860px;margin:0 auto;padding:30px 22px}.k{font-size:12.5px;color:#6b7a90}h1{font-size:23px;line-height:1.2;margin:6px 0 4px}.sub{color:#6b7a90;margin:0 0 16px}
table{width:100%;border-collapse:collapse;background:#fff}th,td{padding:7px 10px;border-bottom:1px solid #eef1f6;text-align:left;vertical-align:top}th{background:#f4f6fa;font-size:12px;color:#4a5870}.r{text-align:right;white-space:nowrap}
.nt{margin-top:16px;padding:12px 14px;border-radius:10px;background:#fff6ec;border:1px solid #f3c99b;font-size:13.5px;color:#7a3f00}
.top{display:flex;align-items:center;gap:12px;background:#fff;border-bottom:1px solid #dde3ec;padding:12px 20px;position:sticky;top:0;z-index:5}.top b{font-size:16px}.top .m{margin-left:auto}
.lay{display:flex;min-height:calc(100vh - 50px)}.side{width:260px;flex:none;background:#fff;border-right:1px solid #dde3ec;padding:12px}
.side .h{font-size:11px;font-weight:700;letter-spacing:.06em;color:#7d8aa0;text-transform:uppercase;margin:6px 6px 6px}
.side button{display:block;width:100%;text-align:left;border:0;background:none;font:inherit;color:inherit;padding:8px 10px;border-radius:9px;cursor:pointer}.side button:hover{background:#f3f6fa}.side button.on{background:#eaf0fa;color:#2f5f9b}.side small{display:block;color:#7d8aa0;font-size:12px}
#main{flex:1;min-width:0;padding:22px 28px;max-width:1100px}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-bottom:14px}.c{background:#fff;border:1px solid #dde3ec;border-radius:12px;padding:12px 14px}.c span{font-size:12.5px;color:#6b7a90}.c b{display:block;font-size:22px;color:#2f5f9b;margin:2px 0}.c small{font-size:12px;color:#7d8aa0}.bad{color:#c22f30!important}
.box{background:#fff;border:1px solid #dde3ec;border-radius:12px;padding:14px 16px;margin-bottom:14px}.box h3{margin:0 0 10px;font-size:15px}.box h4{margin:14px 0 6px;font-size:13px;color:#4a5870}.box summary{cursor:pointer}
.two{display:grid;grid-template-columns:1fr 1fr;gap:14px}.two .box{margin-bottom:14px}
dl{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:0}dt{color:#6b7a90}dd{margin:0}
.ph{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}.ph .m{font-size:12px}.st{display:flex;gap:7px;align-items:center;padding:3px 0;font-size:13px}.st i{flex:none;width:16px;height:16px;border-radius:50%;border:2px solid #cfd8e5;font:700 9px/12px sans-serif;text-align:center;font-style:normal;color:#fff}.st i.done{background:#1f7a45;border-color:#1f7a45}.st i.warn{border-color:#d9922b}
.m{color:#6b7a90;font-weight:400;font-size:13px}.tag{font-size:11.5px;padding:1px 7px;border-radius:99px;background:#eef1f6;color:#4a5870}.tag.g{background:#e6f6ec;color:#1d6b3a}.tag.o{background:#fff1e3;color:#9a5b00}
.fl{display:flex;gap:8px;margin-bottom:8px}.fl input,.fl select{border:1px solid #cfd8e5;border-radius:8px;padding:6px 10px;font:inherit}.fl input{flex:1}
pre{white-space:pre-wrap;font:inherit;margin:10px 0 0;background:#f7f9fc;border-radius:8px;padding:12px}
@media(max-width:800px){.lay{display:block}.side{width:auto;border-right:0;border-bottom:1px solid #dde3ec}.two,.ph{grid-template-columns:1fr}#main{padding:16px}}
@media print{.side,.top,.fl{display:none}.lay{display:block}body{background:#fff}}
</style></head><body>
<div id="ql" class="w"><div class="k">Fahrten-Manager · Backup vom ${H(new Date(data.saved).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }))} · Version ${H(verLabel(data.version))}</div>
<h1>${data.trips.length} ${data.trips.length === 1 ? 'Fahrt' : 'Fahrten'}</h1><p class="sub">Zum Wiederherstellen im Fahrten-Manager „Backup → Öffnen …“ wählen und diese Datei laden.</p>
<table><tr><th>Fahrt</th><th>Datum</th><th>Klassen</th><th class="r">Schüler/innen</th></tr>${rows}</table>
<div class="nt">Im Browser geöffnet zeigt diese Datei alle Angaben: Kennzahlen, Fortschritt, Eckdaten, Kosten, Begleitung, Teilnehmerliste mit Zahlungsstatus und den Elternbrief.</div></div>
<div id="app" hidden><div class="top"><b>Fahrten-Manager · Backup</b><span class="m">${H(new Date(data.saved).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }))} · Version ${H(verLabel(data.version))} · Wiederherstellen: im Fahrten-Manager „Backup → Öffnen …“</span></div>
<div class="lay"><nav class="side"></nav><div id="main"></div></div></div>
<script id="fmbk" type="application/json">${json}</` + `script><script>(${viewer.toString()})()</` + `script></body></html>`;
}

async function restoreAll(j) {
  const ex = new Set((await DB.all('trips')).map(t => t.id));
  const neu = j.trips.filter(x => !ex.has(x.trip.id)).length, gleich = j.trips.length - neu;
  dialog(`<h2>Backup öffnen</h2><p class="just">Das Backup vom <b>${new Date(j.saved).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })}</b> enthält ${j.trips.length} ${j.trips.length === 1 ? 'Fahrt' : 'Fahrten'}.</p>
    <p class="just">${neu ? `${neu} ${neu === 1 ? 'Fahrt wird' : 'Fahrten werden'} hinzugefügt. ` : ''}${gleich ? `${gleich} ${gleich === 1 ? 'Fahrt gibt' : 'Fahrten gibt'} es schon auf diesem Gerät – ${gleich === 1 ? 'sie wird' : 'sie werden'} durch den Stand aus dem Backup ersetzt.` : ''} Andere Fahrten auf diesem Gerät bleiben erhalten.</p>
    <div class="flex" style="justify-content:flex-end;margin-top:16px"><button class="btn" onclick="this.closest('dialog').close()">Abbrechen</button><button class="btn primary" id="rsOk">Wiederherstellen</button></div>`);
  $('#rsOk').onclick = async () => {
    for (const x of j.trips) { if (x.file) await DB.put('files', x.trip.id, bufOf(x.file)); await DB.put('trips', x.trip.id, x.trip); }
    if (j.vorlage && !(await DB.get('files', 'vorlage'))) await DB.put('files', 'vorlage', bufOf(j.vorlage));
    if (STORE.restoreSettings(j.settings)) applyTheme();
    STORE.persist();
    $('#dlg').close(); CUR = null; VIEW = { phase: 'home' }; renderHome(); toast('Backup wiederhergestellt');
  };
}
function backupState() {
  const b = $('#backupBtn'); if (!b) return; const last = +lsGet(BACKUP_KEY) || 0, days = last ? Math.floor((Date.now() - last) / 864e5) : null;
  DB.all('trips').then(ts => { const due = ts.length && (days == null || days >= 7); b.classList.toggle('due', !!due);
    b.title = last ? `Letztes Backup: ${new Date(last).toLocaleDateString('de-DE')}${due ? ' – mal wieder sichern' : ''}` : (ts.length ? 'Noch kein Backup gespeichert' : 'Backup'); });
}
{
  const btn = document.createElement('button'); btn.className = 'btn'; btn.id = 'backupBtn'; btn.setAttribute('aria-haspopup', 'menu');
  btn.innerHTML = '<svg class="hi" viewBox="0 0 24 24"><path d="M12 15V4M7 8l5-5 5 5M5 20h14"/></svg><span class="lbl">Backup</span><svg class="hi" style="width:14px;height:14px" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>';
  $('#helpBtn').after(btn);
  const menu = document.createElement('div'); menu.className = 'tabmenu'; menu.hidden = true; menu.setAttribute('role', 'menu');
  menu.innerHTML = `<button type="button" data-bk="save"><svg class="hi" viewBox="0 0 24 24"><path d="M12 15V4M7 8l5-5 5 5M5 20h14"/></svg><span>Jetzt sichern<small>alle Fahrten in einer Datei</small></span></button>
    <button type="button" data-bk="open"><svg class="hi" viewBox="0 0 24 24"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg><span>Öffnen …<small>Backup oder Sicherung laden</small></span></button>`;
  document.body.append(menu);
  const close = () => { menu.hidden = true; removeEventListener('pointerdown', off, true); }, off = e => { if (!menu.contains(e.target) && !btn.contains(e.target)) close(); };
  btn.onclick = () => { if (!menu.hidden) { close(); return; } menu.hidden = false; const r = btn.getBoundingClientRect(); menu.style.top = (r.bottom + 6) + 'px'; menu.style.left = Math.max(8, Math.min(r.right - menu.offsetWidth, innerWidth - menu.offsetWidth - 8)) + 'px'; addEventListener('pointerdown', off, true); };
  menu.onclick = e => { const b = e.target.closest('[data-bk]'); if (!b) return; close(); if (b.dataset.bk === 'save') backupAll(); else $('#fileIn').click(); };
  backupState();
}

// ---------- iPhone: Phasen als Leiste unten (wie im Classroom-Manager) ----------
const PH_ICONS = {
  cockpit: '<path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  1: '<path d="M5 4h14v16H5z"/><path d="M9 9h6M9 13h6M9 17h3"/>',
  2: '<path d="M4 6h16v12H4z"/><path d="m4 7 8 6 8-6"/>',
  3: '<rect x="4" y="5" width="16" height="11" rx="2"/><path d="M4 11h16M8 19v-3M16 19v-3"/>',
  4: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
};
