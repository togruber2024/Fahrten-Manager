// ---------- Backup aller Fahrten (wie im Classroom-Manager: „Backup“ → Jetzt sichern / Öffnen …) ----------
const BACKUP_KEY = 'fahrten-manager-last-backup';
const b64of = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const bufOf = b64 => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
async function backupAll() {
  if (CUR) await saveTrip();
  const trips = await DB.all('trips'), out = [];
  for (const t of trips) { const f = await DB.get('files', t.id); out.push({ trip: t, file: f ? b64of(f) : null }); }
  const vorlage = await DB.get('files', 'vorlage');
  const data = { app: 'Fahrten-Manager', v: 2, saved: new Date().toISOString(), version: VERSION_FALLBACK, trips: out, vorlage: vorlage ? b64of(vorlage) : null, settings: { palette: lsGet(PAL_KEY), theme: lsGet(THEME_KEY) } };
  const now = new Date(), pad = x => String(x).padStart(2, '0'), stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}-${pad(now.getMinutes())}`;
  download(backupHtml(data), `Fahrten-Manager-${stamp}.html`, 'text/html');
  lsSet(BACKUP_KEY, String(Date.now())); backupState(); toast(`Backup gespeichert (${out.length} ${out.length === 1 ? 'Fahrt' : 'Fahrten'})`);
}
// Backup als HTML-Datei (wie im Classroom-Manager): Daten in <script id="fmbk" type="application/json">.
// Finder-Vorschau (ohne Skripte): kurze Übersicht ohne Namen. Im Browser: Übersicht aller Fahrten mit Kosten und Teilnehmerliste.
function backupHtml(data) {
  const H = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const dt = iso => iso ? iso.split('-').reverse().join('.') : '';
  const rows = data.trips.map(x => { const d = x.trip.d || {}; return `<tr><td><b>${H(tripName(x.trip))}</b></td><td>${H(dt(d.von))}${d.bis && d.bis !== d.von ? ' – ' + H(dt(d.bis)) : ''}</td><td>${H(d.klassen || '')}</td><td class="r">${(d.schueler || []).length || '–'}</td></tr>`; }).join('');
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  const viewer = function () {
    const j = JSON.parse(document.getElementById('fmbk').textContent), H = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const eur = v => typeof v === 'number' ? v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €' : '–', dt = iso => iso ? iso.split('-').reverse().join('.') : '';
    const sum = x => (+x.e1 || 0) + (+x.e2 || 0) + (+x.e3 || 0);
    const box = document.getElementById('fmv'); let h = '';
    j.trips.forEach(x => { const t = x.trip, d = t.d || {}, sus = d.schueler || [];
      const name = [d.art, d.ziel].filter(Boolean).join(' ') + (d.von ? ' ' + d.von.slice(0, 4) : '') || t.fileName;
      h += `<details class="box"><summary><b>${H(name)}</b> <span class="m">${H(dt(d.von))}${d.bis && d.bis !== d.von ? ' – ' + H(dt(d.bis)) : ''}${d.klassen ? ' · ' + H(d.klassen) : ''}</span></summary>
        <div class="cards"><div class="c"><span>Teilnahmebeitrag</span><b>${eur(d.beitrag)}</b></div><div class="c"><span>Schülerinnen/Schüler in der Liste</span><b>${sus.length}</b></div><div class="c"><span>Eingänge gesamt</span><b>${eur(sus.reduce((a, s) => a + sum(s), 0))}</b></div></div>
        <p class="m">Datei: ${H(t.fileName || '–')} · zuletzt geändert ${new Date(t.updated || t.created).toLocaleString('de-DE')}</p>
        ${sus.length ? `<table><tr><th>Name</th><th>Klasse</th><th>Teilnahme</th><th>eingezahlt</th></tr>${sus.map(s => `<tr><td>${H(s.name)}, ${H(s.vorname)}</td><td>${H(s.klasse)}</td><td>${H(s.teilnahme || 'ja')}</td><td class="r">${eur(sum(s))}</td></tr>`).join('')}</table>` : ''}</details>`; });
    box.innerHTML = h; document.getElementById('ql').hidden = true; box.hidden = false;
  };
  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fahrten-Manager – Backup</title><style>
*{box-sizing:border-box}body{margin:0;font:14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#243247;background:#eef2f7}
.w{max-width:860px;margin:0 auto;padding:30px 22px}.k{font-size:12.5px;color:#6b7a90}h1{font-size:23px;margin:6px 0 4px}.sub{color:#6b7a90;margin:0 0 16px}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #dde3ec;border-radius:10px;overflow:hidden;margin-top:10px}th,td{padding:7px 10px;border-bottom:1px solid #eef1f6;text-align:left}th{background:#f4f6fa;font-size:12px;color:#4a5870}.r{text-align:right}
.nt{margin-top:16px;padding:12px 14px;border-radius:10px;background:#fff6ec;border:1px solid #f3c99b;font-size:13.5px;color:#7a3f00}
.box{background:#fff;border:1px solid #dde3ec;border-radius:12px;padding:14px 16px;margin-bottom:12px}.box summary{cursor:pointer;font-size:15px}.m{color:#6b7a90;font-size:13px}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin:12px 0}.c{border:1px solid #dde3ec;border-radius:10px;padding:10px 12px}.c b{display:block;font-size:20px;color:#2f5f9b}.c span{font-size:12px;color:#6b7a90}
</style></head><body><div class="w"><div class="k">Fahrten-Manager · Backup vom ${H(new Date(data.saved).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }))} · Version ${H(verLabel(data.version))}</div>
<h1>${data.trips.length} ${data.trips.length === 1 ? 'Fahrt' : 'Fahrten'}</h1><p class="sub">Zum Wiederherstellen im Fahrten-Manager „Backup → Öffnen …“ wählen und diese Datei laden.</p>
<div id="ql"><table><tr><th>Fahrt</th><th>Datum</th><th>Klassen</th><th class="r">Schüler/innen</th></tr>${rows}</table>
<div class="nt">Im Browser geöffnet zeigt diese Datei zusätzlich Beiträge, Eingänge und Teilnehmerlisten.</div></div>
<div id="fmv" hidden></div></div>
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
