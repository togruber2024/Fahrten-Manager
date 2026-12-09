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
  download(JSON.stringify(data), `Fahrten-Manager Backup ${todayIso()}.json`, 'application/json');
  lsSet(BACKUP_KEY, String(Date.now())); backupState(); toast(`Backup gespeichert (${out.length} ${out.length === 1 ? 'Fahrt' : 'Fahrten'})`);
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
