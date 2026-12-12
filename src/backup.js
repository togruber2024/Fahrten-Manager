/* Fahrten-Manager · Backup
   Übernommen vom Nachschreib-Manager (der es vom Classroom-Manager hat), angepasst an die Fahrten:
   - Backup-Menü in der Kopfzeile: Jetzt sichern · Wiederherstellen … · Alle Backup-Optionen …
   - Erinnerung (Punkt am Backup-Knopf) nach 7 Tagen oder vielen Änderungen ohne Backup
   - Dateiformat: HTML (im Browser lesbar, in der App wiederherstellbar) – Excel gibt es je Fahrt über „Excel speichern“
   - Speicherort (Downloads · Jedes Mal fragen · Fester Ordner) und automatische Sicherung in einen Ordner
     (nur wo der Browser Datei-/Ordnerzugriff erlaubt, z. B. Chrome/Edge am Mac/PC)
   - Verschlüsselung mit Touch ID (Passkey, WebAuthn-PRF) und Notfall-Passwort
   - Komplettsicherung (mit Geräte-Einstellungen), Speicheranzeige, Daten prüfen, Fehlerprotokoll,
     Wiederherstellen rückgängig machen, Backup-Datei ins Fenster ziehen
   Speicher-Regel: nur eigene Schlüssel „fahrten-manager-…“ (lsGet/lsSet verweigern alles andere). Ordnerfreigaben,
   Schlüssel und der Rückgängig-Stand liegen in der eigenen IndexedDB „fahrten-manager-backup“ – nie im localStorage. */
const BK = (() => {
'use strict';
const FORMAT = 'fahrten-manager-backup', ENC = 'fahrten-manager-encrypted';
const K = { last: 'fahrten-manager-last-backup', changes: 'fahrten-manager-changes-since-backup', loc: 'fahrten-manager-backup-location', errors: 'fahrten-manager-errorlog', hint: 'fahrten-manager-safari-hint', dev: 'fahrten-manager-device-id', restored: 'fahrten-manager-last-restore' };
const get = lsGet, put = lsSet, E = id => document.getElementById(id);
const pad = v => String(v).padStart(2, '0'), H = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fileStamp = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}-${pad(d.getMinutes())}`;
const when = iso => { const d = new Date(iso || ''); return isNaN(d) ? '' : d.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
const say = msg => toast(msg);
const dl = (blob, name) => { const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000); };
const devId = () => { let v = get(K.dev); if (!v) { v = Math.random().toString(36).slice(2, 6); put(K.dev, v); } return v; };
const safari = /Safari\//.test(navigator.userAgent) && !/Chrome|Chromium|CriOS|FxiOS|Edg\//.test(navigator.userAgent);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const canAsk = typeof window.showSaveFilePicker === 'function', canFolder = typeof window.showDirectoryPicker === 'function';
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

/* ---------- Fehlerprotokoll (höchstens 30 Einträge, nur auf diesem Gerät, ohne Namen) ---------- */
function logError(msg, src) { try { const a = JSON.parse(get(K.errors) || '[]'); a.unshift({ at: new Date().toISOString(), msg: String(msg || 'Unbekannter Fehler').slice(0, 300), src: src || '' }); put(K.errors, JSON.stringify(a.slice(0, 30))); } catch { } }
addEventListener('error', e => logError(e.message, (String(e.filename || '').split('/').pop() || '') + (e.lineno ? ':' + e.lineno : '')));
addEventListener('unhandledrejection', e => logError(e.reason?.message || e.reason, 'Promise'));

/* ---------- kleine Dialoge ---------- */
function modal(html, cls = '') { const d = document.createElement('dialog'); d.className = 'bk-ask ' + cls; d.innerHTML = html; document.body.append(d); d.showModal(); return d; }
function confirmBox(text, ok = 'OK', danger = false) { return new Promise(res => { const d = modal(`<p>${H(text)}</p><div class="bk-ask-actions"><button type="button" class="btn" data-c>Abbrechen</button><button type="button" class="btn primary${danger ? ' bk-danger-fill' : ''}" data-o>${H(ok)}</button></div>`);
  const done = v => { d.close(); d.remove(); res(v); }; d.querySelector('[data-o]').onclick = () => done(true); d.querySelector('[data-c]').onclick = () => done(false); d.addEventListener('cancel', e => { e.preventDefault(); done(false); }); d.querySelector('[data-o]').focus(); }); }
function alertBox(text, extra = '') { return new Promise(res => { const d = modal(`<p>${H(text)}</p>${extra}<div class="bk-ask-actions"><button type="button" class="btn primary" data-o>OK</button></div>`); const done = () => { d.close(); d.remove(); res(); }; d.querySelector('[data-o]').onclick = done; d.addEventListener('cancel', e => { e.preventDefault(); done(); }); }); }
function askPassword(text, twice) { return new Promise(res => {
  const d = modal(`<p>${H(text)}</p><input type="password" autocomplete="${twice ? 'new-password' : 'current-password'}" placeholder="${twice ? 'Notfall-Passwort' : 'Passwort'}" aria-label="Passwort">${twice ? '<input type="password" autocomplete="new-password" placeholder="Wiederholen" aria-label="Passwort wiederholen">' : ''}<p class="bk-err" role="alert"></p><div class="bk-ask-actions"><button type="button" class="btn" data-c>Abbrechen</button><button type="button" class="btn primary" data-o>OK</button></div>`);
  const [a, b] = d.querySelectorAll('input'), err = d.querySelector('.bk-err'); a.focus(); const done = v => { d.close(); d.remove(); res(v); };
  const ok = () => { if (!a.value) { err.textContent = 'Bitte ein Passwort eingeben.'; return; } if (b && a.value !== b.value) { err.textContent = 'Die Passwörter stimmen nicht überein.'; return; } if (b && a.value.length < 6) { err.textContent = 'Bitte mindestens 6 Zeichen verwenden.'; return; } done(a.value); };
  d.querySelector('[data-o]').onclick = ok; d.querySelector('[data-c]').onclick = () => done(null); d.addEventListener('cancel', e => { e.preventDefault(); done(null); }); d.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ok(); } }); }); }
function touchButton(title, text) { return new Promise(res => {
  const d = modal(`<div class="bk-lock" aria-hidden="true">🔒</div><p><strong>${H(title)}</strong><br>${H(text)}</p><button type="button" class="btn primary bk-wide" data-t>Mit Touch ID öffnen</button><button type="button" class="btn bk-wide" data-p>Notfall-Passwort eingeben</button><button type="button" class="btn bk-wide" data-c>Abbrechen</button>`, 'center');
  const done = v => { d.close(); d.remove(); res(v); }; d.querySelector('[data-t]').onclick = () => done('touch'); d.querySelector('[data-p]').onclick = () => done('pw'); d.querySelector('[data-c]').onclick = () => done(null); d.addEventListener('cancel', e => { e.preventDefault(); done(null); }); }); }

/* ---------- eigene IndexedDB „fahrten-manager-backup“ (Ordnerfreigaben, Schlüssel, Rückgängig-Stand – nie im Backup) ---------- */
const kv = (() => { const open = () => new Promise((res, rej) => { const r = indexedDB.open('fahrten-manager-backup', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  return { async get(k) { const d = await open(); try { return await new Promise((res, rej) => { const r = d.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); } finally { d.close(); } },
    async set(k, v) { const d = await open(); try { await new Promise((res, rej) => { const tx = d.transaction('kv', 'readwrite'); v == null ? tx.objectStore('kv').delete(k) : tx.objectStore('kv').put(v, k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); } finally { d.close(); } } }; })();

/* ---------- Verschlüsselung ----------
   Ein zufälliger Backup-Schlüssel (AES-256-GCM) verschlüsselt jede Datei. Er steckt in jeder Datei zweimal, selbst verschlüsselt:
   mit dem Notfall-Passwort (PBKDF2) und – falls eingerichtet – mit Touch ID / Face ID (Passkey mit PRF). Speichern braucht keine
   Bestätigung; Wiederherstellen fragt Touch ID, sonst das Notfall-Passwort. Ein Gerät ohne eigene Einrichtung übernimmt die
   Verschlüsselung beim ersten erfolgreichen Öffnen. */
const crypt = (() => {
  const te = new TextEncoder(), td = new TextDecoder();
  const b64 = buf => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), rnd = n => crypto.getRandomValues(new Uint8Array(n));
  const canPasskey = () => !!(window.PublicKeyCredential && navigator.credentials && window.isSecureContext && location.protocol !== 'file:');
  const available = () => !!(window.crypto?.subtle);
  let cfg = null; const ready = kv.get('crypto').then(c => { cfg = c || null; }).catch(() => { });
  async function store(c) { cfg = c; await kv.set('crypto', c); ui(); }
  const aes = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  async function pwKey(pw, salt) { const base = await crypto.subtle.importKey('raw', te.encode(pw), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
  async function seal(key, bytes) { const iv = rnd(12); return { iv: b64(iv), data: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes)) }; }
  async function unseal(key, box) { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.data))); }
  async function wrapPw(master, pw) { const salt = rnd(16); return { salt: b64(salt), ...await seal(await pwKey(pw, salt), master) }; }
  async function prfGet(credId, salt) {
    const cred = await navigator.credentials.get({ publicKey: { challenge: rnd(32), allowCredentials: [{ type: 'public-key', id: unb64(credId) }], userVerification: 'required', timeout: 60000, extensions: { prf: { eval: { first: unb64(salt) } } } } });
    const out = cred?.getClientExtensionResults?.()?.prf?.results?.first; if (!out) throw Object.assign(new Error('Dieses Gerät unterstützt die Verschlüsselung mit Touch ID nicht.'), { name: 'NoPrf' }); return aes(new Uint8Array(out)); }
  async function prfCreate() {
    const cred = await navigator.credentials.create({ publicKey: { rp: { name: 'Fahrten-Manager' }, user: { id: rnd(16), name: 'Fahrten-Manager Backup', displayName: 'Fahrten-Manager Backup' }, challenge: rnd(32),
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { residentKey: 'required', userVerification: 'required' }, timeout: 60000, extensions: { prf: {} } } });
    const ext = cred?.getClientExtensionResults?.()?.prf; if (ext && ext.enabled === false) throw Object.assign(new Error('Touch ID kann hier nicht für die Verschlüsselung genutzt werden.'), { name: 'NoPrf' }); return b64(cred.rawId); }
  async function addTouch(c) {
    try { const credId = await prfCreate(), salt = b64(rnd(32)); let key;
      try { key = await prfGet(credId, salt); } catch (e) { if (e?.name === 'NoPrf') throw e; if (await touchButton('Touch ID bestätigen', 'Einmal bestätigen, damit Touch ID deine Backups öffnen kann.') !== 'touch') throw e; key = await prfGet(credId, salt); }
      return { credId, salt, wrap: await seal(key, unb64(c.master)) }; }
    catch (e) { await alertBox((e?.name === 'NoPrf' ? e.message : 'Touch ID wurde nicht eingerichtet.') + ' Die Backups werden trotzdem verschlüsselt und lassen sich mit dem Notfall-Passwort öffnen.'); return null; } }
  const on = () => !!(cfg?.on && cfg.master);
  async function setup() {
    let c = cfg?.master ? { ...cfg } : null;
    if (!c?.pwWrap) { const pw = await askPassword('Notfall-Passwort festlegen. Es öffnet deine verschlüsselten Backups, wenn Touch ID nicht verfügbar ist (z. B. auf einem anderen Gerät). Gut aufbewahren – ohne Touch ID und ohne dieses Passwort lässt sich ein Backup nicht mehr öffnen.', true); if (pw === null) return false;
      const master = c?.master ? unb64(c.master) : rnd(32); c = { ...(c || {}), master: b64(master), keyId: b64(rnd(8)), pwWrap: await wrapPw(master, pw) }; }
    if (!c.prf && canPasskey()) c.prf = await addTouch(c);
    await store({ ...c, on: true }); return true; }
  async function changePw() { if (!cfg?.master) return; const pw = await askPassword('Neues Notfall-Passwort. Es gilt für alle künftigen Backups; ältere Backups öffnen weiterhin mit dem alten Passwort (oder Touch ID).', true); if (pw === null) return; await store({ ...cfg, pwWrap: await wrapPw(unb64(cfg.master), pw) }); say('Notfall-Passwort geändert.'); }
  async function touch() { if (!cfg?.master || !canPasskey()) return; const prf = await addTouch(cfg); if (prf) { await store({ ...cfg, prf }); say('Touch ID eingerichtet.'); } }
  async function off() { await store({ ...cfg, on: false }); }
  /* Backup → Text (verschlüsselt, wenn eingeschaltet) */
  async function text(data) { if (!on()) return JSON.stringify(data); const body = await seal(await aes(unb64(cfg.master)), te.encode(JSON.stringify(data)));
    return JSON.stringify({ format: ENC, app: 'Fahrten-Manager', version: 1, createdAt: data.createdAt, full: !!data.full, keyId: cfg.keyId, wraps: { pw: cfg.pwWrap, ...(cfg.prf ? { prf: cfg.prf } : {}) }, ...body }); }
  async function unlock(obj) {
    const title = 'Verschlüsseltes Backup' + (when(obj.createdAt) ? ' vom ' + when(obj.createdAt) : ''), prf = obj.wraps?.prf;
    const viaPrf = async () => unseal(await prfGet(prf.credId, prf.salt), prf.wrap);
    if (prf && canPasskey()) { const t0 = performance.now();
      try { return await viaPrf(); } catch (e) { if (e?.name === 'NotAllowedError' && performance.now() - t0 < 600) { const c = await touchButton(title, 'Zum Öffnen Touch ID verwenden.'); if (c === null) throw Error('Abgebrochen.'); if (c === 'touch') { try { return await viaPrf(); } catch { } } } } }
    for (; ;) { const pw = await askPassword(title + (prf && canPasskey() ? ' – Touch ID hat nicht geklappt. Bitte das Notfall-Passwort eingeben.' : ' – bitte das Notfall-Passwort eingeben.'), false); if (pw === null) throw Error('Abgebrochen.');
      try { return await unseal(await pwKey(pw, unb64(obj.wraps.pw.salt)), obj.wraps.pw); } catch { await alertBox('Das Passwort ist falsch.'); } } }
  async function maybeDecrypt(obj) {
    if (obj?.format !== ENC) return obj; if (!available()) throw Error('Dieser Browser kann verschlüsselte Backups nicht öffnen.');
    await ready; const master = await unlock(obj), plain = JSON.parse(td.decode(await unseal(await aes(master), obj)));
    if (!cfg?.master) { try { await store({ on: true, master: b64(master), keyId: obj.keyId, pwWrap: obj.wraps.pw, prf: obj.wraps.prf || null, adopted: new Date().toISOString() }); } catch { } }
    return plain; }
  function ui() { const box = E('bkCryptOn'); if (!box) return; box.checked = on(); E('bkCryptPw').hidden = !on(); E('bkCryptTouch').hidden = !(on() && !cfg?.prf && canPasskey()); E('bkCryptWarn').hidden = !on();
    sum('bkSecCrypt', on() ? (cfg?.prf ? 'An · Touch ID' : 'An · Passwort') : 'Aus'); }
  ready.then(ui);
  return { on, text, maybeDecrypt, setup, changePw, touch, off, ui, available, ready };
})();

/* ---------- Backup-Daten: alle Fahrten mit Excel-Datei, lesbarer Zusammenfassung und leerer Vorlage ---------- */
async function backupData(full = false) {
  if (CUR) { clearTimeout(saveT); await saveTrip(); }
  const trips = (await DB.all('trips')).sort((a, b) => (b.updated || 0) - (a.updated || 0)), out = [];
  for (const t of trips) { const f = await DB.get('files', t.id); out.push({ trip: t, file: f ? b64of(f) : null, view: f ? await tripView(t, f) : null }); }
  const vorlage = await DB.get('files', 'vorlage'), now = new Date().toISOString();
  const d = { format: FORMAT, app: 'Fahrten-Manager', v: 3, createdAt: now, saved: now, version: VERSION_FALLBACK, trips: out, vorlage: vorlage ? b64of(vorlage) : null };
  if (full) { d.full = true; d.settings = STORE.settings(); d.device = { location: get(K.loc) || '' }; }
  return d;
}
async function htmlBackup(data) { const text = await crypt.text(data); return backupHtml(data, text, crypt.on()); }

/* ---------- Speicherort ---------- */
const where = (() => {
  let handle = null;
  const mode = () => { let m = get(K.loc) || ''; if (m === 'folder' && !canFolder) m = ''; return ['downloads', 'ask', 'folder'].includes(m) ? m : (canAsk ? 'ask' : 'downloads'); };
  function render() { const m = mode(); document.querySelectorAll('input[name=bkLocation]').forEach(r => r.checked = r.value === m); E('bkFolderRow').hidden = m !== 'folder'; E('bkFolderName').textContent = handle ? handle.name : 'Noch kein Ordner gewählt';
    sum('bkSecLocation', m === 'folder' ? (handle ? `Ordner „${handle.name}“` : 'Ordner wählen …') : m === 'ask' ? 'Jedes Mal fragen' : 'Downloads'); }
  async function choose() { try { const h = await window.showDirectoryPicker({ id: 'fahrten-backup-target', mode: 'readwrite' }); handle = h; await kv.set('folder', h); put(K.loc, 'folder'); note('bkLocationNote', `Backups werden ab jetzt im Ordner „${h.name}“ gespeichert.`); render(); return true; } catch (e) { if (e.name !== 'AbortError') note('bkLocationNote', 'Ordner konnte nicht gewählt werden: ' + e.message, true); render(); return false; } }
  function init() {
    if (!canAsk && !canFolder) { E('bkSecLocation').hidden = true; return; }
    if (!canFolder) document.querySelector('[data-folder-opt]').remove();
    E('bkSecLocation').addEventListener('change', async e => { const r = e.target.closest('input[name=bkLocation]'); if (!r) return; note('bkLocationNote', ''); if (r.value === 'folder' && !handle && !await choose()) { render(); return; } put(K.loc, r.value); render(); });
    E('bkFolderChange').onclick = choose; kv.get('folder').then(h => { if (h) handle = h; render(); }).catch(render); render(); }
  /* vom Speichern-Klick aus aufrufen (Nutzeraktion); liefert {file,where} oder null (= Download) */
  async function prepare(name) { const m = mode();
    if (m === 'ask' && canAsk) return { file: await window.showSaveFilePicker({ suggestedName: name, types: [{ description: 'Fahrten-Manager-Backup', accept: { 'text/html': ['.html'] } }] }), where: null };
    if (m === 'folder' && canFolder) { if (!handle && !await choose()) throw Object.assign(new Error('Kein Ordner gewählt.'), { name: 'AbortError' });
      let p = await handle.queryPermission({ mode: 'readwrite' }); if (p !== 'granted') p = await handle.requestPermission({ mode: 'readwrite' });
      if (p !== 'granted') throw new Error(`Kein Schreibzugriff auf den Ordner „${handle.name}“. Bitte erlauben oder einen anderen Speicherort wählen.`);
      return { file: await handle.getFileHandle(name, { create: true }), where: handle.name }; }
    return null; }
  return { init, prepare, render, mode };
})();

/* ---------- Änderungszähler: jede gespeicherte Änderung an Fahrten oder Dateien ---------- */
let rev = 0, restoring = false;
{ const p = DB.put, d = DB.del, bump = s => { if (s !== 'trips' && s !== 'files') return; rev++; if (!restoring) put(K.changes, String((Number(get(K.changes)) || 0) + 1)); clearTimeout(bump.t); bump.t = setTimeout(refreshDue, 500); };
  DB.put = (s, k, v) => p(s, k, v).then(r => { bump(s); return r; }); DB.del = (s, k) => d(s, k).then(r => { bump(s); return r; }); }

/* ---------- Automatische Sicherung in einen Ordner (30 Minuten nach der letzten Eingabe) ---------- */
const auto = (() => {
  const QUIET = 30 * 60000, hm = t => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  let handle = null, enabled = false, busy = false, lastContent = '', seen = '', changedAt = 0, lastSaved = '';
  const status = (t, bad) => note('bkAutoStatus', t, bad);
  const content = () => String(rev);
  function controls() { E('bkAutoStop').hidden = !enabled; E('bkAutoResume').hidden = true; E('bkAutoFolder').textContent = enabled ? 'Ordner wechseln' : 'Ordner auswählen'; sum('bkSecAuto', enabled && handle ? `An · ${handle.name}` : 'Aus'); }
  async function save(force = false, flush = false) {
    if (!enabled || !handle || busy || restoring) return; busy = true;
    try { if (await handle.queryPermission({ mode: 'readwrite' }) !== 'granted') { status('Sicherung pausiert. Bitte „Zugriff erlauben“ anklicken.'); E('bkAutoResume').hidden = false; return; }
      E('bkAutoResume').hidden = true; const c = content();
      if (!force) { if (c !== seen) { seen = c; changedAt = Date.now(); } if (c === lastContent) return;
        if (!flush && Date.now() - changedAt < QUIET) { status(`Aktiv · Ordner: ${handle.name} · Nächste Sicherung um ${hm(changedAt + QUIET)} (30 Minuten nach der letzten Eingabe)` + (lastSaved ? ` · Zuletzt gesichert: ${lastSaved}` : '')); return; } }
      const name = `Fahrten-Manager-${fileStamp(new Date())}-automatisch-${devId()}.html`, file = await handle.getFileHandle(name, { create: true }), w = await file.createWritable();
      try { await w.write(await htmlBackup(await backupData())); await w.close(); } catch (e) { try { await w.abort(); } catch { } throw e; }
      markBackup(); lastContent = seen = c; lastSaved = new Date().toLocaleString('de-DE'); status(`Aktiv · Ordner: ${handle.name} · Zuletzt gesichert: ${lastSaved}`); }
    catch (e) { status(`Automatische Sicherung fehlgeschlagen: ${e.message}. Bitte das manuelle Backup verwenden.`, true); logError('Automatische Sicherung: ' + e.message, 'backup.js'); }
    finally { busy = false; } }
  /* neuerer Stand von einem anderen Gerät im selben Ordner? */
  async function newer() { try { if (!handle || restoring || await handle.queryPermission({ mode: 'readwrite' }) !== 'granted') return;
    const since = Math.max(Number(get(K.restored) || 0), Number(get(K.last) || 0)), me = devId(); let best = null;
    for await (const [name, h] of handle.entries()) { if (h.kind !== 'file' || !/^Fahrten-Manager-.*\.html$/.test(name) || name.includes('-' + me + '.')) continue; const f = await h.getFile(); if (f.lastModified > since + 60000 && (!best || f.lastModified > best.lastModified)) best = f; }
    if (!best) return; try { if (sessionStorage.getItem('fahrten-manager-newer-skip') === best.name) return; } catch { }
    document.querySelector('.bk-banner')?.remove(); const bar = document.createElement('div'); bar.className = 'bk-banner'; bar.setAttribute('role', 'status');
    bar.innerHTML = '<span></span><button type="button" class="btn sm primary" data-now>Laden …</button><button type="button" class="btn sm" data-later>Später</button>';
    bar.querySelector('span').textContent = `Im Sicherungsordner liegt ein neuerer Stand von einem anderen Gerät (${new Date(best.lastModified).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} Uhr).`;
    bar.querySelector('[data-later]').onclick = () => { try { sessionStorage.setItem('fahrten-manager-newer-skip', best.name); } catch { } bar.remove(); };
    bar.querySelector('[data-now]').onclick = () => { bar.remove(); restoreFile(best); };
    document.querySelector('header.top').after(bar); } catch { } }
  function init() {
    if (!canFolder) { E('bkSecAuto').hidden = true; return; }
    status('Noch nicht eingerichtet. Wähle einen Sicherungsordner aus.'); controls();
    E('bkAutoFolder').onclick = async () => { try { const h = await window.showDirectoryPicker({ id: 'fahrten-backup', mode: 'readwrite' }); await kv.set('auto', { handle: h, enabled: true }); handle = h; enabled = true; controls(); await save(true); } catch (e) { if (e.name !== 'AbortError') status('Ordner konnte nicht eingerichtet werden: ' + e.message, true); } };
    E('bkAutoResume').onclick = async () => { try { if (await handle.requestPermission({ mode: 'readwrite' }) === 'granted') await save(true); else status('Kein Schreibzugriff. Automatische Sicherung bleibt pausiert.', true); } catch (e) { status(e.message, true); } };
    E('bkAutoStop').onclick = async () => { try { await kv.set('auto', { enabled: false }); enabled = false; handle = null; lastContent = ''; controls(); status('Automatische Sicherung deaktiviert. Vorhandene Dateien bleiben erhalten.'); } catch (e) { status(e.message, true); } };
    kv.get('auto').then(s => { if (s?.enabled && s.handle) { handle = s.handle; enabled = true; controls(); lastContent = seen = content(); status(`Aktiv · Ordner: ${handle.name} · Gesichert wird 30 Minuten nach der nächsten Eingabe`); setTimeout(newer, 3000); } }).catch(() => status('Die Ordnerfreigabe konnte nicht geladen werden. Bitte einen Ordner auswählen.', true));
    setInterval(() => save(), 30000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { save(); newer(); } }); addEventListener('pagehide', () => save(false, true)); }
  return { init, save, reset() { lastContent = seen = content(); } };
})();

/* ---------- Erinnerung ---------- */
const age = () => { const t = Number(get(K.last) || 0); return t ? Math.floor((Date.now() - t) / 864e5) : null; };
function lastText() { const a = age(); if (a === null) return 'Noch kein Backup erstellt.'; return 'Letztes Backup: ' + (a === 0 ? 'heute' : a === 1 ? 'gestern' : `vor ${a} Tagen`) + ` (${new Date(Number(get(K.last))).toLocaleDateString('de-DE')})`; }
async function refreshDue() { let n = 0; try { n = (await DB.keys('trips')).length; } catch { }
  const a = age(), t0 = Number(get(K.last) || 0), many = t0 && Date.now() - t0 > 3 * 36e5 ? Number(get(K.changes) || 0) : 0, due = n > 0 && (a === null || a >= 7 || many >= 20), b = E('backupBtn');
  if (b) { b.classList.toggle('backup-due', due); b.title = due ? (a === null ? 'Noch kein Backup – jetzt sichern' : many >= 20 && a < 7 ? `Seit dem letzten Backup ${many} Änderungen – jetzt sichern` : `Letztes Backup vor ${a} Tagen – jetzt sichern`) : lastText(); }
  const l = E('bkLast'); if (l) { l.textContent = lastText() + (many >= 20 ? ` · seitdem ${many} Änderungen` : ''); l.classList.toggle('is-due', due); } }
function markBackup() { put(K.last, String(Date.now())); put(K.changes, '0'); refreshDue(); }

/* ---------- Speichern ---------- */
function sum(id, text) { const e = document.querySelector('#' + id + ' [data-sum]'); if (e) e.textContent = text; }
function note(id, text, bad) { const e = E(id); if (!e) return; e.textContent = text || ''; e.classList.toggle('bad', !!bad); }
async function saveBackup({ full = false } = {}) {
  const name = `Fahrten-Manager-${full ? 'Komplett-' : ''}${fileStamp(new Date())}.html`;
  const target = await where.prepare(name); /* zuerst: Dateiauswahl braucht den frischen Klick */
  const data = await backupData(full), blob = new Blob([await htmlBackup(data)], { type: 'text/html' }), n = plural(data.trips.length, 'Fahrt', 'Fahrten');
  if (target) { const w = await target.file.createWritable(); await w.write(blob); await w.close(); markBackup(); return target.where ? `Gespeichert im Ordner „${target.where}“: ${name}` : (full ? `Die Komplettsicherung wurde gespeichert (${n}).` : `Das Backup wurde gespeichert (${n}).`); }
  dl(blob, name); markBackup(); return (full ? 'Die Komplettsicherung' : 'Das Backup') + ` (${n}) wurde als Download bereitgestellt.`; }

/* ---------- Wiederherstellen ---------- */
async function readBackupFile(file) {
  let text = await file.text();
  if (/^\s*</.test(text)) { const m = text.match(/<script id="fmbk" type="application\/json">([\s\S]*?)<\/script>/); if (!m) throw Error('Diese HTML-Datei enthält kein Fahrten-Manager-Backup.'); text = m[1]; }
  let obj; try { obj = JSON.parse(text); } catch { throw Error('Diese Datei ist kein gültiges Fahrten-Manager-Backup.'); }
  obj = await crypt.maybeDecrypt(obj);
  if (obj?.app !== 'Fahrten-Manager') throw Error('Bitte ein gültiges Fahrten-Manager-Backup auswählen.');
  if (!Array.isArray(obj.trips)) { if (obj.trip && obj.file) return { single: true, obj }; throw Error('Bitte ein gültiges Fahrten-Manager-Backup auswählen.'); }
  for (const x of obj.trips) if (!x || !x.trip || !x.trip.id || !x.trip.d) throw Error('Das Backup ist unvollständig.');
  return obj; }
async function contents(obj) {
  const ex = new Set(await DB.keys('trips')), neu = obj.trips.filter(x => !ex.has(x.trip.id)).length, gleich = obj.trips.length - neu;
  const sus = obj.trips.reduce((n, x) => n + ((x.trip.d.schueler || []).length), 0), names = obj.trips.slice(0, 6).map(x => '   · ' + tripName(x.trip)).join('\n') + (obj.trips.length > 6 ? `\n   · … und ${obj.trips.length - 6} weitere` : '');
  return `${obj.full ? 'Komplettsicherung' : 'Backup'} vom ${when(obj.createdAt || obj.saved) || 'unbekannten Datum'}\n\nIm Backup:\n✓ ${plural(obj.trips.length, 'Fahrt', 'Fahrten')}${obj.trips.length ? '\n' + names : ''}\n✓ ${plural(sus, 'Teilnehmer/in', 'Teilnehmer/innen')} in den Teilnehmerlisten` + (obj.vorlage ? '\n✓ leere Vorlage' : '') + (obj.full ? '\n✓ Einstellungen dieses Geräts' : '')
    + `\n\n${neu ? `${plural(neu, 'Fahrt wird', 'Fahrten werden')} hinzugefügt. ` : ''}${gleich ? `${plural(gleich, 'Fahrt gibt', 'Fahrten gibt')} es schon – ${gleich === 1 ? 'sie wird' : 'sie werden'} durch den Stand aus dem Backup ersetzt. ` : ''}Andere Fahrten auf diesem Gerät bleiben unverändert.`; }
/* Stand vor dem Wiederherstellen/Löschen: genau einer, in der eigenen IndexedDB (nicht im localStorage) */
async function snapshot(label, what) { const trips = await DB.all('trips'), files = {}; for (const k of await DB.keys('files')) files[k] = await DB.get('files', k); await kv.set('undo', { at: new Date().toISOString(), label, what, trips, files }); }
async function putBack(u) { restoring = true; try { await DB.clear('trips'); await DB.clear('files'); for (const [k, v] of Object.entries(u.files || {})) await DB.put('files', k, v); for (const t of u.trips || []) await DB.put('trips', t.id, t); } finally { restoring = false; } }
async function restoreFile(file) {
  try { const obj = await readBackupFile(file);
    if (obj.single) { await restoreBackup(new TextEncoder().encode(JSON.stringify(obj.obj)).buffer); return true; }
    if (!await confirmBox('Fahrten aus diesem Backup wiederherstellen?\n\n' + await contents(obj), 'Wiederherstellen')) return false;
    if (CUR) { clearTimeout(saveT); await saveTrip(); }
    await snapshot(when(obj.createdAt || obj.saved), 'restore');
    restoring = true;
    try { for (const x of obj.trips) { if (x.file) await DB.put('files', x.trip.id, bufOf(x.file)); await DB.put('trips', x.trip.id, x.trip); }
      if (obj.vorlage && !(await DB.get('files', 'vorlage'))) await DB.put('files', 'vorlage', bufOf(obj.vorlage)); } finally { restoring = false; }
    if (obj.full) { const st = obj.settings || {}; for (const k of SETTINGS_KEYS) if (typeof st[k] === 'string' && st[k].length < 40) put(k, st[k]); applyTheme(); if (['downloads', 'ask', 'folder'].includes(obj.device?.location)) put(K.loc, obj.device.location); where.render(); }
    else if (STORE.restoreSettings(obj.settings)) applyTheme();
    STORE.persist(); put(K.restored, String(Date.now())); put(K.changes, '0'); auto.reset(); refreshDue(); refreshUndo();
    E('backupDialog').close(); E('dlg').open && E('dlg').close(); CUR = null; VIEW = { phase: 'home' }; renderHome(); say(`Backup wiederhergestellt (${plural(obj.trips.length, 'Fahrt', 'Fahrten')}).`); return true; }
  catch (e) { if (e?.message !== 'Abgebrochen.') { await alertBox('Diese Datei konnte nicht geladen werden: ' + e.message); logError('Wiederherstellen: ' + e.message, 'backup.js'); } return false; } }
async function refreshUndo() { let u = null; try { u = await kv.get('undo'); } catch { } E('bkUndoRow').hidden = !u; if (u) E('bkUndoText').textContent = u.what === 'reset' ? `Zuletzt gelöscht am ${when(u.at)}.` : `Zuletzt wiederhergestellt am ${when(u.at)}${u.label ? ` (Backup vom ${u.label})` : ''}.`; }
async function undoRestore() { let u = null; try { u = await kv.get('undo'); } catch { } if (!u) return;
  if (!await confirmBox(`Den Stand vor dem ${u.what === 'reset' ? 'Löschen' : 'Wiederherstellen'} am ${when(u.at)} zurückholen? Was seitdem eingetragen wurde, geht dabei verloren.`, 'Rückgängig machen')) return;
  if (CUR) { clearTimeout(saveT); CUR = null; } await putBack(u); await kv.set('undo', null); auto.reset(); refreshUndo(); refreshDue(); VIEW = { phase: 'home' }; renderHome(); say((u.what === 'reset' ? 'Löschen' : 'Wiederherstellen') + ' rückgängig gemacht.'); }

/* ---------- Speicher: eigener Anteil + alle Apps dieser Adresse (ohne fremde Daten zu lesen) ---------- */
async function storage() {
  const mb = n => n < 1e6 ? `${Math.max(1, Math.round(n / 1e3)).toLocaleString('de-DE')} KB` : n < 1e9 ? `${(n / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 1 })} MB` : `${(n / 1e9).toLocaleString('de-DE', { maximumFractionDigits: 1 })} GB`;
  const parts = { 'Angaben der Fahrten (Teilnehmer, Zahlungen, Notizen)': 0, 'Excel-Dateien der Fahrten': 0, 'Leere Vorlage': 0, 'Rückgängig-Stand': 0, 'Einstellungen und Protokoll': 0 };
  try { for (const t of await DB.all('trips')) parts['Angaben der Fahrten (Teilnehmer, Zahlungen, Notizen)'] += JSON.stringify(t).length;
    for (const k of await DB.keys('files')) { const f = await DB.get('files', k); parts[k === 'vorlage' ? 'Leere Vorlage' : 'Excel-Dateien der Fahrten'] += f ? f.byteLength : 0; }
    const u = await kv.get('undo'); if (u) { parts['Rückgängig-Stand'] += JSON.stringify(u.trips || []).length; for (const v of Object.values(u.files || {})) parts['Rückgängig-Stand'] += v ? v.byteLength : 0; }
    for (const k of [...Object.values(K), ...SETTINGS_KEYS, 'fahrten-manager-last-version', 'fahrten-manager-help-seen', 'fahrten-manager-help-news-seen', 'fahrten-manager-zuletzt-fahrten']) { const v = get(k); if (v != null) parts['Einstellungen und Protokoll'] += k.length + v.length; } } catch { }
  const own = Object.values(parts).reduce((a, b) => a + b, 0); let usage = 0, quota = 0; try { const e = await navigator.storage.estimate(); usage = e.usage || 0; quota = e.quota || 0; } catch { }
  const pct = quota ? Math.min(100, Math.round(usage / quota * 100)) : 0, pctText = usage && pct < 1 ? 'unter 1 %' : `${pct} %`, bar = E('bkBar');
  bar.style.width = Math.max(pct, 1) + '%'; bar.className = pct >= 85 ? 'high' : pct >= 70 ? 'mid' : ''; sum('bkSecStorage', `${mb(own)} · ${pctText} belegt`);
  E('bkStorageText').textContent = `Der Fahrten-Manager speichert in seiner eigenen Datenbank und belegt ${mb(own)}.` + (quota ? ` Alle Apps unter dieser Adresse zusammen nutzen ${mb(usage)} von etwa ${mb(quota)}, die der Browser bereitstellt (${pctText}).` : '');
  E('bkParts').innerHTML = Object.entries(parts).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<li><span>${H(k)}</span><span>${own ? (n / own * 100 < 1 ? '<1' : Math.round(n / own * 100)) : 0} %</span></li>`).join(''); }

/* ---------- Daten prüfen ---------- */
async function checkData() {
  const found = [], fixed = [], norm = s => String(s || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('de-DE');
  const trips = await DB.all('trips'), ids = new Set(trips.map(t => t.id)), fkeys = await DB.keys('files');
  let orphan = 0; for (const k of fkeys) if (k !== 'vorlage' && !ids.has(k)) { await DB.del('files', k); orphan++; }
  if (orphan) fixed.push(`${plural(orphan, 'übrig gebliebene Excel-Datei', 'übrig gebliebene Excel-Dateien')} ohne Fahrt entfernt`);
  const byName = new Map();
  for (const t of trips) { const n = tripName(t), d = t.d || {};
    if (!fkeys.includes(t.id)) found.push(`„${n}“: Die Excel-Datei fehlt – „Excel speichern“ geht nicht. Bitte die Fahrt aus ihrer Excel-Datei neu öffnen.`);
    const k = norm(n); if (byName.has(k)) found.push(`Zwei Fahrten heißen „${n}“ – zum Unterscheiden eine umbenennen (Stift neben dem Namen).`); else byName.set(k, n);
    const sus = d.schueler || [], seen = new Map(); let leer = 0;
    for (const s of sus) { if (!String(s.name || '').trim() && !String(s.vorname || '').trim()) { leer++; continue; } const key = norm(s.name) + '|' + norm(s.vorname) + '|' + norm(s.klasse); seen.set(key, (seen.get(key) || 0) + 1); }
    const dup = [...seen.values()].filter(c => c > 1).reduce((a, c) => a + c - 1, 0);
    if (dup) found.push(`„${n}“: ${plural(dup, 'Teilnehmer/in steht', 'Teilnehmer/innen stehen')} doppelt in der Teilnehmerliste (gleicher Name und gleiche Klasse).`);
    if (leer) found.push(`„${n}“: ${plural(leer, 'Zeile', 'Zeilen')} in der Teilnehmerliste ohne Namen.`);
    if (sus.length > 185) found.push(`„${n}“: ${sus.length} Teilnehmer/innen – die Excel-Vorlage hat nur Platz für 185.`);
    if (d.von && d.bis && d.bis < d.von) found.push(`„${n}“: Das Rückreisedatum liegt vor dem Abreisedatum.`); }
  const box = E('bkCheckResult'); box.hidden = false; box.classList.toggle('ok', !found.length);
  box.innerHTML = (found.length ? `<strong>${plural(found.length, 'Hinweis', 'Hinweise')}</strong><ul>${found.slice(0, 20).map(x => `<li>${H(x)}</li>`).join('')}</ul>` : '<strong>Alles in Ordnung.</strong> Keine Unstimmigkeiten gefunden.') + (fixed.length ? `<p style="margin:6px 0 0">Behoben: ${H(fixed.join(' · '))}.</p>` : '');
  sum('bkSecCheck', found.length ? plural(found.length, 'Hinweis', 'Hinweise') : 'Geprüft · in Ordnung'); }
async function showErrors() { let a = []; try { a = JSON.parse(get(K.errors) || '[]'); } catch { }
  if (!a.length) { await alertBox('Keine Fehler aufgezeichnet.'); return; }
  const list = `<ul style="max-height:40vh;overflow:auto;padding-left:18px;font-size:12.5px">${a.map(e => `<li><b>${H(when(e.at))}</b> · ${H(e.msg)}${e.src ? ` <span style="color:var(--ink-2)">(${H(e.src)})</span>` : ''}</li>`).join('')}</ul>`;
  const d = modal(`<p><strong>Fehlerprotokoll</strong><br>Die letzten ${a.length} aufgezeichneten Fehler (nur auf diesem Gerät, ohne Namen aus den Fahrten).</p>${list}<div class="bk-ask-actions"><button type="button" class="btn" data-x>Protokoll leeren</button><button type="button" class="btn primary" data-o>OK</button></div>`);
  const done = () => { d.close(); d.remove(); }; d.querySelector('[data-o]').onclick = done; d.querySelector('[data-x]').onclick = () => { put(K.errors, null); done(); say('Fehlerprotokoll geleert.'); }; d.addEventListener('cancel', e => { e.preventDefault(); done(); }); }
/* Fahrten von diesem Gerät löschen (mit Rückgängig) */
async function resetData() {
  const trips = (await DB.all('trips')).sort((a, b) => (b.updated || 0) - (a.updated || 0)), hasV = !!(await DB.get('files', 'vorlage'));
  if (!trips.length && !hasV) { await alertBox('Auf diesem Gerät sind keine Fahrten gespeichert.'); return; }
  const d = modal(`<p><strong>Fahrten von diesem Gerät löschen</strong><br>Backups, Excel-Dateien im Fahrtenordner und andere Geräte bleiben erhalten. Bis zum nächsten Löschen oder Wiederherstellen lässt sich das rückgängig machen.</p>
    <div class="bk-picks">${trips.map(t => `<label class="bk-check"><input type="checkbox" value="${H(t.id)}"> ${H(tripName(t))}</label>`).join('')}${hasV ? '<label class="bk-check"><input type="checkbox" value="vorlage"> Leere Vorlage</label>' : ''}</div>
    <div class="bk-ask-actions"><button type="button" class="btn" data-c>Abbrechen</button><button type="button" class="btn primary bk-danger-fill" data-o disabled>Löschen</button></div>`);
  const boxes = [...d.querySelectorAll('input[type=checkbox]')], ok = d.querySelector('[data-o]'), done = () => { d.close(); d.remove(); };
  d.addEventListener('change', () => { const n = boxes.filter(b => b.checked).length; ok.disabled = !n; ok.textContent = n ? `${n} löschen` : 'Löschen'; });
  d.querySelector('[data-c]').onclick = done; d.addEventListener('cancel', e => { e.preventDefault(); done(); });
  ok.onclick = async () => { const pick = boxes.filter(b => b.checked).map(b => b.value); done(); if (CUR) { clearTimeout(saveT); await saveTrip(); CUR = null; }
    await snapshot('', 'reset'); for (const id of pick) { if (id !== 'vorlage') await DB.del('trips', id); await DB.del('files', id); }
    await STORE.setCount((await DB.keys('trips')).length); refreshUndo(); refreshDue(); E('backupDialog').close(); VIEW = { phase: 'home' }; renderHome(); say(`${plural(pick.length, 'Eintrag', 'Einträge')} gelöscht – rückgängig unter Backup → Alle Backup-Optionen.`); }; }

/* ---------- Menü und Fenster ---------- */
const ICO = { up: '<svg class="hi" viewBox="0 0 24 24"><path d="M12 16V5M7 9l5-5 5 5M5 20h14"/></svg>', down: '<svg class="hi" viewBox="0 0 24 24"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>', more: '<svg class="hi" viewBox="0 0 24 24"><path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/></svg>', chev: '<svg class="hi" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>' };
const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn lbl-btn'; btn.id = 'backupBtn'; btn.title = 'Backup'; btn.setAttribute('aria-label', 'Backup'); btn.setAttribute('aria-haspopup', 'menu'); btn.setAttribute('aria-expanded', 'false');
btn.innerHTML = ICO.up + '<span class="lbl">Backup</span>' + ICO.chev; E('helpBtn').after(btn);
document.body.insertAdjacentHTML('beforeend', `<div class="bk-menu" id="backupMenu" role="menu" hidden><button type="button" role="menuitem" id="bkNow">${ICO.up}Jetzt sichern</button><button type="button" role="menuitem" id="bkRestoreMenu">${ICO.down}Wiederherstellen …</button><hr><button type="button" role="menuitem" id="bkOptions">${ICO.more}Alle Backup-Optionen …</button></div>
<dialog class="detaildialog backup-dialog" id="backupDialog"><div class="detailhead"><div><h3>Backup</h3><p>Sichert alle Fahrten mit ihren Excel-Dateien, Teilnehmerlisten, Zahlungen, Häkchen und Notizen sowie die leere Vorlage.</p></div><button type="button" class="detailclose" id="backupClose" aria-label="Schließen">✕</button></div><div class="detailbody">
<p class="bk-last" id="bkLast"></p><p class="bk-safari" id="bkSafari" hidden>Hinweis: Safari kann gespeicherte Daten löschen, wenn die App 7 Tage nicht geöffnet wurde. Als App im Dock (Ablage → „Zum Dock hinzufügen“) bzw. auf dem Home-Bildschirm (Teilen → „Zum Home-Bildschirm“) gilt das nicht.</p>
<div class="bk-sections">
<details class="bk-sec" id="bkSecLocation"><summary><span>Speicherort</span><em data-sum></em></summary><div class="bk-body"><div class="bk-radios" role="radiogroup" aria-label="Speicherort für Backups"><label><input type="radio" name="bkLocation" value="downloads"> Downloads</label><label><input type="radio" name="bkLocation" value="ask"> Jedes Mal fragen</label><label data-folder-opt><input type="radio" name="bkLocation" value="folder"> Fester Ordner</label></div><div class="bk-folder" id="bkFolderRow" hidden><span aria-hidden="true">📁</span><span class="bk-folder-name" id="bkFolderName">Noch kein Ordner gewählt</span><button type="button" class="btn sm" id="bkFolderChange">Ändern …</button></div><p class="bk-note" id="bkLocationNote" role="status"></p></div></details>
<details class="bk-sec" id="bkSecAuto"><summary><span>Automatische Sicherung</span><em data-sum></em></summary><div class="bk-body"><p>Sichert 30 Minuten nach deiner letzten Eingabe, solange die App geöffnet ist (auch im Hintergrund). Die Dateinamen enthalten Datum und Uhrzeit; frühere Sicherungen bleiben erhalten.</p><div class="bk-row"><button type="button" class="btn sm" id="bkAutoFolder">Ordner auswählen</button><button type="button" class="btn sm" id="bkAutoResume" hidden>Zugriff erlauben</button><button type="button" class="btn sm" id="bkAutoStop" hidden>Deaktivieren</button></div><p class="bk-note" id="bkAutoStatus" role="status"></p></div></details>
<details class="bk-sec" id="bkSecCrypt"><summary><span>Verschlüsselung</span><em data-sum></em></summary><div class="bk-body"><label class="bk-check"><input type="checkbox" id="bkCryptOn"> Backups verschlüsseln</label><p>Backup-Dateien (auch die automatische Sicherung) sind dann nur mit Touch ID oder deinem Notfall-Passwort lesbar. Auf deinen Geräten mit demselben iCloud-Schlüsselbund reicht Touch ID. Die Excel-Dateien aus „Excel speichern“ bleiben unverschlüsselt.</p><div class="bk-row"><button type="button" class="btn sm" id="bkCryptPw" hidden>Notfall-Passwort ändern …</button><button type="button" class="btn sm" id="bkCryptTouch" hidden>Touch ID einrichten …</button></div><p class="bk-warn" id="bkCryptWarn" hidden>Notfall-Passwort gut aufbewahren: Ohne Touch ID und ohne dieses Passwort lässt sich ein verschlüsseltes Backup nicht mehr öffnen.</p><p class="bk-note" id="bkCryptNote" role="status"></p></div></details>
<details class="bk-sec" id="bkSecExtra"><summary><span>Zusätzlich sichern</span><em data-sum></em></summary><div class="bk-body"><div class="bk-card"><strong>Komplettsicherung</strong><p>Eine Datei mit allem: normales Backup und die Einstellungen dieses Geräts (Farbgestaltung, Erscheinungsbild, Speicherort). Gut für ein neues Gerät. Laden wie ein normales Backup über „Wiederherstellen“.</p><button type="button" class="btn sm" id="bkFull">Komplettsicherung speichern …</button></div><div class="bk-card"><strong>Was ist wo gesichert?</strong><dl class="bk-where"><dt>Im normalen Backup</dt><dd>Alle Fahrten mit Excel-Datei, Eckdaten, Kosten, Begleitpersonen, Teilnehmerliste mit Zahlungen, eigener Fahrtname, Notizen, erledigte Schritte und die leere Vorlage</dd><dt>Nur in der Komplettsicherung</dt><dd>Einstellungen dieses Geräts</dd><dt>Gar nicht</dt><dd>Ordnerfreigaben, Verschlüsselungs-Schlüssel und der Rückgängig-Stand – sie bleiben auf diesem Gerät</dd></dl></div></div></details>
<details class="bk-sec" id="bkSecStorage"><summary><span>Speicher</span><em data-sum></em></summary><div class="bk-body"><div class="bk-bar"><i id="bkBar"></i></div><p id="bkStorageText"></p><ul class="bk-parts" id="bkParts"></ul><p class="bk-scale"><span>bis 70 % alles gut</span><span>70–85 % im Blick behalten</span><span>ab 85 % Warnung</span></p></div></details>
<details class="bk-sec" id="bkSecCheck"><summary><span>Daten prüfen</span><em data-sum></em></summary><div class="bk-body"><p>Findet Fahrten ohne Excel-Datei, gleichnamige Fahrten, doppelte oder leere Einträge in Teilnehmerlisten und mehr Teilnehmer, als die Vorlage fasst – und räumt übrig gebliebene Dateien auf.</p><div class="bk-row"><button type="button" class="btn sm" id="bkCheck">Daten prüfen</button><button type="button" class="btn sm" id="bkErrors">Fehlerprotokoll …</button></div><div id="bkCheckResult" class="bk-result" hidden></div><div class="bk-danger"><button type="button" class="btn sm danger" id="bkReset">Fahrten von diesem Gerät löschen …</button><small>Löscht ausgewählte Fahrten auf diesem Gerät. Backups, Excel-Dateien und andere Geräte bleiben erhalten.</small></div></div></details>
</div>
<div class="bk-undo" id="bkUndoRow" hidden><span id="bkUndoText"></span><button type="button" class="btn sm" id="bkUndo">Rückgängig machen</button></div>
<div class="bk-actions"><button type="button" class="btn primary" id="backupsave">Speichern</button><button type="button" class="btn" id="backupload">Wiederherstellen</button><button type="button" class="btn" id="backupDone">Schließen</button></div>
<p class="bk-status" id="bkStatus" role="status"></p><input class="backup-file" id="backupfile" type="file" accept=".html,text/html,.json,application/json,.fahrt"></div></dialog>`);
const menu = E('backupMenu'), dlg = E('backupDialog'), status = t => { E('bkStatus').textContent = t || ''; };
function openMenu() { menu.hidden = false; const r = btn.getBoundingClientRect(); menu.style.top = (r.bottom + 6) + 'px'; menu.style.right = Math.max(8, innerWidth - r.right) + 'px'; menu.style.maxHeight = (innerHeight - r.bottom - 18) + 'px'; btn.setAttribute('aria-expanded', 'true'); menu.querySelector('button').focus(); }
function closeMenu() { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
btn.addEventListener('click', e => { e.stopPropagation(); menu.hidden ? openMenu() : closeMenu(); });
document.addEventListener('pointerdown', e => { if (!menu.hidden && !menu.contains(e.target) && !btn.contains(e.target)) closeMenu(); });
menu.addEventListener('keydown', e => { const items = [...menu.querySelectorAll('button')], i = items.indexOf(document.activeElement); if (e.key === 'Escape') { closeMenu(); btn.focus(); } else if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); } else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); } });
addEventListener('resize', closeMenu);
function openDialog() { status(''); refreshDue(); refreshUndo(); storage(); crypt.ui(); dlg.showModal(); }
const pick = () => E('backupfile').click();
E('bkOptions').onclick = () => { closeMenu(); openDialog(); };
E('bkNow').onclick = async () => { closeMenu(); try { say(await saveBackup()); } catch (e) { if (e.name !== 'AbortError') { await alertBox('Backup fehlgeschlagen: ' + e.message); logError('Backup: ' + e.message, 'backup.js'); } } };
E('bkRestoreMenu').onclick = () => { closeMenu(); pick(); };
E('backupClose').onclick = () => dlg.close(); dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
E('backupDone').onclick = () => dlg.close();
E('backupsave').onclick = async () => { status('Backup wird erstellt …'); try { const msg = await saveBackup(); status(msg); setTimeout(() => { if (dlg.open) dlg.close(); say(msg); }, 1400); } catch (e) { status(e.name === 'AbortError' ? 'Speichern abgebrochen.' : 'Backup fehlgeschlagen: ' + e.message); if (e.name !== 'AbortError') logError('Backup: ' + e.message, 'backup.js'); } };
E('backupload').onclick = pick;
E('backupfile').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (f) await restoreFile(f); });
E('bkFull').onclick = async () => { status('Komplettsicherung wird erstellt …'); try { status(await saveBackup({ full: true })); } catch (e) { status(e.name === 'AbortError' ? 'Speichern abgebrochen.' : 'Komplettsicherung fehlgeschlagen: ' + e.message); } };
E('bkCheck').onclick = checkData; E('bkErrors').onclick = showErrors; E('bkUndo').onclick = undoRestore; E('bkReset').onclick = resetData;
E('bkCryptOn').addEventListener('change', async e => { note('bkCryptNote', '');
  if (e.target.checked) { if (!crypt.available()) { e.target.checked = false; note('bkCryptNote', 'Dieser Browser unterstützt keine Verschlüsselung.', true); return; }
    try { if (await crypt.setup()) note('bkCryptNote', 'Verschlüsselung ist an. Neue Backups sind ab jetzt geschützt.'); else e.target.checked = false; } catch (err) { e.target.checked = false; note('bkCryptNote', 'Verschlüsselung konnte nicht eingerichtet werden: ' + err.message, true); } }
  else { if (await confirmBox('Verschlüsselung ausschalten? Neue Backups sind dann wieder ohne Passwort lesbar. Bereits verschlüsselte Backups öffnen weiterhin mit Touch ID oder dem Notfall-Passwort.', 'Ausschalten')) { await crypt.off(); note('bkCryptNote', 'Verschlüsselung ist aus.'); } else e.target.checked = true; }
  crypt.ui(); });
E('bkCryptPw').onclick = () => crypt.changePw(); E('bkCryptTouch').onclick = () => crypt.touch();
dlg.addEventListener('toggle', e => { if (e.target.id === 'bkSecStorage' && e.target.open) storage(); }, true);

/* Datei ins Fenster ziehen: Backup → wiederherstellen, Excel → als Planungsdatei öffnen */
let dragDepth = 0, veil = null; const isFile = e => [...(e.dataTransfer?.types || [])].includes('Files');
addEventListener('dragenter', e => { if (!isFile(e)) return; e.preventDefault(); if (dragDepth++ === 0) { veil = document.createElement('div'); veil.className = 'bk-drop'; veil.textContent = 'Loslassen zum Öffnen – Planungsdatei (Excel) oder Backup'; document.body.append(veil); } });
addEventListener('dragover', e => { if (isFile(e)) e.preventDefault(); });
addEventListener('dragleave', e => { if (!isFile(e)) return; if (--dragDepth <= 0) { dragDepth = 0; veil?.remove(); } });
addEventListener('drop', e => { if (!isFile(e)) return; e.preventDefault(); dragDepth = 0; veil?.remove(); const f = e.dataTransfer.files[0]; if (!f) return;
  if (/\.xlsx$/i.test(f.name)) openFile(f); else if (/\.(html?|json|fahrt)$/i.test(f.name)) restoreFile(f); else alertBox('Bitte eine Planungsdatei (Excel) oder eine Backup-Datei (HTML) ziehen.'); });

/* Safari-Hinweis: Safari kann Daten nach 7 Tagen ohne Nutzung löschen (nicht als App im Dock/Home-Bildschirm) */
const atRisk = safari && !standalone && /^https?:$/.test(location.protocol);
E('bkSafari').hidden = !atRisk;
if (atRisk && !get(K.hint)) DB.keys('trips').then(k => { if (!k.length) return; const bar = document.createElement('div'); bar.className = 'bk-banner'; bar.setAttribute('role', 'status'); bar.innerHTML = '<span><strong>Tipp:</strong> Safari kann die Daten löschen, wenn die App 7 Tage nicht geöffnet wird. Füge sie zum Dock bzw. Home-Bildschirm hinzu oder sichere regelmäßig.</span><button type="button" class="btn sm">Verstanden</button>'; bar.querySelector('button').onclick = () => { put(K.hint, '1'); bar.remove(); }; document.querySelector('header.top').after(bar); }).catch(() => { });

where.init(); auto.init(); refreshDue(); refreshUndo(); setInterval(refreshDue, 600000);
return { saveBackup, restoreFile, readBackupFile, backupData, htmlBackup, crypt, pick, refreshDue };
})();
