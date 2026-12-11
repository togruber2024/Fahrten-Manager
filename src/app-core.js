// ---------- Fahrten-Manager: Grundgerüst ----------
const VERSION_FALLBACK = 1; // = VERSION in sw.js (1 = 0.01)
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isNum = v => typeof v === 'number' && isFinite(v);
const eur = (v, dash) => isNum(v) ? v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €' : (dash || '–');
const numDe = v => isNum(v) ? String(v).replace('.', ',') : '';
function parseDe(s) { s = String(s == null ? '' : s).trim().replace(/\s|€/g, ''); if (!s) return null; if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, ''); s = s.replace(',', '.'); const n = Number(s); return isNaN(n) ? null : n; }
const fmtDate = iso => { if (!iso) return ''; const [y, m, d] = iso.split('-'); return `${d}.${m}.${y}`; };
const todayIso = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 864e5);
const weekend = iso => { if (!iso) return false; const w = new Date(iso + 'T12:00:00Z').getUTCDay(); return w === 0 || w === 6; };
const ICON = {
  check: '<svg class="hi" viewBox="0 0 24 24"><path d="M5 12.5 10 17l9-10"/></svg>',
  info: '<svg class="hi" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/></svg>',
  warn: '<svg class="hi" viewBox="0 0 24 24"><path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17h.01"/></svg>',
  copy: '<svg class="hi" viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
  plus: '<svg class="hi" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  down: '<svg class="hi" viewBox="0 0 24 24"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>',
  up: '<svg class="hi" viewBox="0 0 24 24"><path d="M12 20V9M7 13l5-5 5 5M5 4h14"/></svg>',
  print: '<svg class="hi" viewBox="0 0 24 24"><path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><path d="M7 14.5h10V21H7z"/></svg>',
  left: '<svg class="hi" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  right: '<svg class="hi" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
  trash: '<svg class="hi" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
};
function toast(t, ms) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), ms || 2800); }
function dialog(html) { $('#dlgBody').innerHTML = html; const d = $('#dlg'); if (!d.open) d.showModal(); return d; }

// ---------- Speicher (IndexedDB, nur auf diesem Gerät) ----------
const DB = (() => {
  let db;
  const open = () => db ? Promise.resolve(db) : new Promise((res, rej) => { const r = indexedDB.open('fahrten-manager', 1); r.onupgradeneeded = () => { r.result.createObjectStore('trips'); r.result.createObjectStore('files'); }; r.onsuccess = () => { db = r.result; res(db); }; r.onerror = () => rej(r.error); });
  const tx = (store, mode, fn) => open().then(db => new Promise((res, rej) => { const t = db.transaction(store, mode), s = t.objectStore(store); const q = fn(s); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }));
  return { get: (s, k) => tx(s, 'readonly', st => st.get(k)), put: (s, k, v) => tx(s, 'readwrite', st => st.put(v, k)), del: (s, k) => tx(s, 'readwrite', st => st.delete(k)), all: s => tx(s, 'readonly', st => st.getAll()) };
})();

// ---------- Zustand ----------
let CUR = null;           // { trip, book }
let VIEW = { phase: 'home', step: null };
let CALC = null;
const calc = () => CALC || (CALC = MODEL.calc(CUR.book, CUR.trip.d));
const V = (sh, ref) => { const v = calc().v(sh, ref); return v instanceof FX.Err ? null : v; };
const VS = (sh, ref) => { const v = calc().v(sh, ref); return v == null || v instanceof FX.Err ? '' : (typeof v === 'number' ? numDe(v) : String(v)); };
let saveT;
function dirty() { CALC = null; if (!CUR) return; CUR.trip.updated = Date.now(); clearTimeout(saveT); saveT = setTimeout(saveTrip, 400); }
function saveTrip() { if (CUR) return DB.put('trips', CUR.trip.id, CUR.trip).catch(e => toast('Speichern nicht möglich: ' + e.message)); }

function tripName(t) {
  const d = t.d; if (d.titel && d.titel.trim()) return d.titel.trim(); if (!d.ziel && !d.art) return t.fileName ? t.fileName.replace(/\.xlsx$/i, '') : 'Neue Fahrt';
  return [d.art, d.ziel].filter(Boolean).join(' ') + (d.von ? ' ' + d.von.slice(0, 4) : '');
}

// ---------- Pfade lesen/schreiben (z. B. "ausgaben.2.gruppe") ----------
function getP(obj, path) { return path.split('.').reduce((o, k) => o == null ? undefined : o[k], obj); }
function setP(obj, path, val) { const ks = path.split('.'); let o = obj; for (let i = 0; i < ks.length - 1; i++) { const k = ks[i]; if (o[k] == null) o[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; o = o[k]; } o[ks[ks.length - 1]] = val; }

// ---------- Bausteine für Formulare ----------
const UI = {
  q(label, why, body, opt) { return `<div class="q${opt && opt.cls ? ' ' + opt.cls : ''}">${label ? `<span class="ql">${label}</span>` : ''}${why ? `<span class="why">${why}</span>` : ''}${body}</div>`; },
  text(path, o = {}) { const v = getP(CUR.trip.d, path); return `<input type="text" data-b="${path}" value="${esc(v)}"${o.ph ? ` placeholder="${esc(o.ph)}"` : ''} class="${o.cls || 'w-l'}"${o.list ? ` list="${o.list}"` : ''}${o.live ? ' data-live-in' : ''}>`; },
  num(path, o = {}) { const v = getP(CUR.trip.d, path); return `<input type="text" inputmode="decimal" data-b="${path}" data-t="num" value="${esc(numDe(v))}" class="num ${o.cls || ''}"${o.ph ? ` placeholder="${esc(o.ph)}"` : ''} data-live-in>`; },
  date(path, o = {}) { const v = getP(CUR.trip.d, path); return `<input type="date" data-b="${path}" value="${esc(v || '')}"${o.min ? ` min="${o.min}"` : ''}>`; },
  time(path) { const v = getP(CUR.trip.d, path); return `<input type="time" data-b="${path}" value="${esc(v || '')}">`; },
  sel(path, opts, o = {}) { const v = getP(CUR.trip.d, path) || ''; return `<select data-b="${path}" class="${o.cls || ''}"><option value="">${o.empty || 'bitte wählen'}</option>${opts.map(x => { const [val, lab] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(val)}"${val === v ? ' selected' : ''}>${esc(lab)}</option>`; }).join('')}</select>`; },
  seg(path, opts) { const v = getP(CUR.trip.d, path); return `<div class="seg">${opts.map(x => { const [val, lab] = Array.isArray(x) ? x : [x, x]; return `<button type="button" data-set="${path}" data-val="${esc(val)}" class="${val === v ? 'on' : ''}">${esc(lab)}</button>`; }).join('')}</div>`; },
  chips(path, opts) { const v = getP(CUR.trip.d, path); return `<div class="chips">${opts.map(x => { const [val, lab] = Array.isArray(x) ? x : [x, x]; return `<button type="button" class="chip${val === v ? ' on' : ''}" data-set="${path}" data-val="${esc(val)}">${esc(lab)}</button>`; }).join('')}</div>`; },
  yn(path) { return UI.seg(path, [['ja', 'Ja'], ['nein', 'Nein']]); },
  bool(path, label, small) { const v = !!getP(CUR.trip.d, path); return `<label class="check${v ? ' on' : ''}"><input type="checkbox" data-b="${path}" data-t="bool"${v ? ' checked' : ''}><span>${label}${small ? `<small>${small}</small>` : ''}</span></label>`; },
  todo(key, label, small) { const v = CUR.trip.d.done[key]; return `<label class="check${v ? ' on' : ''}"><input type="checkbox" data-done="${key}"${v ? ' checked' : ''}><span>${label}${v ? ` <span class="badge ok">erledigt ${fmtDate(v)}</span>` : ''}${small ? `<small>${small}</small>` : ''}</span></label>`; },
  f(label, body) { return `<label class="f"><span>${label}</span>${body}</label>`; },
  msg(kind, html) { return html ? `<div class="msg ${kind}">${ICON[kind === 'ok' ? 'check' : kind === 'info' ? 'info' : 'warn']}<div>${html}</div></div>` : ''; },
  live(sh, ref, fmt) { return `<span data-live="${sh}!${ref}" data-fmt="${fmt || ''}">${fmtLive(V(sh, ref), fmt)}</span>`; },
  excel(list) { // Hinweise der Excel-Datei (rote Meldungen) anzeigen
    const out = []; for (const [sh, ref] of list) { const v = V(sh, ref); if (v && typeof v === 'string' && v.trim()) out.push(v.trim()); }
    return out.length ? UI.msg('warn', '<b>Hinweis aus der Excel-Datei:</b> ' + out.map(esc).join('<br>')) : '';
  },
  orig(row) { const t = checklistText(row); return t ? `<div class="orig">Checkliste: ${esc(t)}</div>` : ''; },
  letter(title, body, id) {
    body = String(body || '').replace(/MIttag/g, 'Mittag').replace(/veranllassen/g, 'veranlassen');
    if (CUR && isTag(CUR.trip.d)) body = body.replace(/ ?Die Unterbringung Ihres Kindes erfolgt voraussichtlich [^\n]*?\./, '');
    return `<div class="lhead"><b>${title}</b><button class="btn sm" data-act="copy" data-src="${id}">${ICON.copy}Kopieren</button></div><div class="letter" id="${id}">${esc(body)}</div>`;
  },
};
function fmtLive(v, fmt) { if (v instanceof FX.Err) return '–'; if (fmt === 'eur') return eur(v); if (fmt === 'int') return isNum(v) ? String(Math.round(v)) : '–'; return v == null ? '' : esc(typeof v === 'number' ? numDe(v) : v); }
function checklistText(rows) { if (!CUR) return ''; const cs = CUR.book.cells.Checkliste; if (!cs) return ''; return [].concat(rows).map(r => { const [col, a, b] = r; const out = []; for (let i = a; i <= (b || a); i++) { const c = cs.get(col + i); if (c && c.v) out.push(String(c.v).trim()); } return out.join(' '); }).join(' ').replace(/\s+/g, ' ').trim(); }

// ---------- Ereignisse ----------
function bindMain() {
  const main = $('#main');
  main.addEventListener('input', e => { const el = e.target.closest('[data-b]'); if (!el || el.type === 'checkbox' || el.tagName === 'SELECT') return; setFromEl(el); if (el.hasAttribute('data-live-in')) updateLive(); });
  main.addEventListener('change', e => {
    const el = e.target;
    if (el.matches('[data-done]')) { CUR.trip.d.done[el.dataset.done] = el.checked ? todayIso() : undefined; if (!el.checked) delete CUR.trip.d.done[el.dataset.done]; dirty(); render(); return; }
    if (el.matches('[data-b]')) { setFromEl(el); if (el.tagName === 'INPUT' && /^(text|email|tel|number)$/.test(el.type)) { updateLive(); scheduleRender(); } else render(); }
  });
  document.addEventListener('pointerdown', () => { pointerDown = true; }, true);
  document.addEventListener('pointerup', () => { pointerDown = false; if (pendingRender) setTimeout(() => { if (pendingRender) { pendingRender = false; render(); } }, 0); }, true);
  main.addEventListener('click', e => {
    const s = e.target.closest('[data-set]'); if (s) { const cur = getP(CUR.trip.d, s.dataset.set); const val = s.dataset.val; setP(CUR.trip.d, s.dataset.set, s.hasAttribute('data-toggle') && cur === val ? '' : val); dirty(); render(); return; }
    const a = e.target.closest('[data-act]'); if (a && ACT[a.dataset.act]) { e.preventDefault(); ACT[a.dataset.act](a, e); return; }
    const g = e.target.closest('[data-go]'); if (g) { go(g.dataset.go); return; }
    const p = e.target.closest('[data-phase]'); if (p) { openPhase(p.dataset.phase); return; }
  });
}
let pointerDown = false, pendingRender = false;
function scheduleRender() { pendingRender = true; if (!pointerDown) setTimeout(() => { if (pendingRender) render(); }, 0); }
function setFromEl(el) {
  const t = el.dataset.t; let v;
  if (t === 'num') v = parseDe(el.value); else if (t === 'bool') v = el.checked; else v = el.value;
  setP(CUR.trip.d, el.dataset.b, v); dirty();
}
function updateLive() {
  CALC = null;
  $$('[data-live]').forEach(el => { const [sh, ref] = el.dataset.live.split('!'); el.innerHTML = fmtLive(V(sh, ref), el.dataset.fmt); });
  $$('[data-livefn]').forEach(el => { const f = LIVE[el.dataset.livefn]; if (f) el.innerHTML = f(); });
}
const LIVE = {};
const isTag = d => !!(d && !d.tagAus && d.art === 'Exkursion' && d.von && (!d.bis || d.bis === d.von));
const stTitle = s => typeof s.title === 'function' ? s.title(CUR ? CUR.trip.d : MODEL.blank()) : s.title;
const VSTEPS = d => STEPS.filter(s => !(s.skip && s.skip(d)));
const ACT = {};
ACT.rename = () => { const d = CUR.trip.d, auto = (() => { const x = d.titel; d.titel = ''; const n = tripName(CUR.trip); d.titel = x; return n; })();
  dialog(`<h2>Fahrt umbenennen</h2><p class="muted small just">Der Name gilt nur in der App (Übersicht, „Meine Fahrten“, Backup). Die Excel-Datei behält ihren Dateinamen.</p>
    <input type="text" id="rnIn" class="w-l" style="width:100%" value="${esc(d.titel || auto)}" placeholder="${esc(auto)}">
    <div class="flex" style="justify-content:space-between;margin-top:16px"><button class="btn" id="rnAuto" title="Name wieder aus Art, Ziel und Jahr bilden">Automatisch: ${esc(auto)}</button><span class="flex"><button class="btn" onclick="this.closest('dialog').close()">Abbrechen</button><button class="btn primary" id="rnOk">Speichern</button></span></div>`);
  const inp = $('#rnIn'); inp.focus(); inp.select();
  const save = v => { d.titel = v === auto ? '' : v; $('#dlg').close(); dirty(); render(); };
  $('#rnOk').onclick = () => save(inp.value.trim()); $('#rnAuto').onclick = () => save('');
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save(inp.value.trim()); } }); };

// ---------- Navigation ----------
function go(stepId) { const st = STEPS.find(s => s.id === stepId); if (!st) return; VIEW = { phase: st.phase, step: st.id }; render(); window.scrollTo({ top: 0 }); }
function openPhase(ph) { if (ph === 'cockpit') { VIEW = { phase: 'cockpit' }; render(); return; } const list = VSTEPS(CUR.trip.d).filter(s => s.phase === +ph); const firstOpen = list.find(s => status(s) !== 'done') || list[0]; VIEW = { phase: +ph, step: firstOpen.id }; render(); window.scrollTo({ top: 0 }); }
function status(st) { try { return st.status ? st.status(CUR.trip.d) : ''; } catch (e) { return ''; } }

function render() {
  pendingRender = false;
  const keepFocus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.b : null;
  const sy = window.scrollY;
  $('#topTrip').classList.toggle('hide', !CUR);
  document.documentElement.classList.toggle('in-trip', !!CUR && VIEW.phase !== 'home');
  $('#exportBtn').classList.toggle('hide', !CUR);
  if (!CUR || VIEW.phase === 'home') { renderHome(); return; }
  $('#tripTitle').title = tripName(CUR.trip); $('#tripTitle').innerHTML = esc(tripName(CUR.trip)) + (isTag(CUR.trip.d) ? ' <span class="badge ok" style="vertical-align:2px">Tagesexkursion</span>' : '');
  const d = CUR.trip.d;
  const phases = [['cockpit', 'Übersicht'], [1, 'Planung'], [2, 'Anmeldung & Zahlungen'], [3, 'Während der Fahrt'], [4, 'Abrechnung']];
  let h = `<nav class="phases">${phases.map(([k, l]) => { const list = VSTEPS(d).filter(s => s.phase === k); const done = list.length && list.every(s => status(s) === 'done');
    return `<button data-phase="${k}" data-short="${['Übersicht', 'Planung', 'Anmeldung', 'Fahrt', 'Abrechnung'][k === 'cockpit' ? 0 : k]}" class="${VIEW.phase === k ? 'active' : ''}"><svg class="ph-ic" viewBox="0 0 24 24" aria-hidden="true">${(typeof PH_ICONS !== 'undefined' && PH_ICONS[k]) || ''}</svg>${k === 'cockpit' ? '' : `<span class="pnum${done ? ' ok' : ''}">${done ? '✓' : k}</span>`}<span class="ph-l">${l}</span></button>`; }).join('')}</nav>`;
  if (VIEW.phase === 'cockpit') h += renderCockpit();
  else {
    if (isTag(d)) applyTagDefaults(d);
    const VS_ = VSTEPS(d), list = VS_.filter(s => s.phase === VIEW.phase), st = list.find(s => s.id === VIEW.step) || list[0], i = list.indexOf(st);
    const all = VS_.indexOf(st), prev = VS_[all - 1], next = VS_[all + 1];
    let body = ''; try { body = st.render(d); } catch (e) { console.error(e); body = UI.msg('bad', 'Fehler beim Anzeigen: ' + esc(e.message)); }
    h += `<div class="wiz"><div class="card steps">${list.map(s => { const stt = status(s); return `<button data-go="${s.id}" class="${s === st ? 'active' : ''}"><span class="sdot ${stt}">${stt === 'done' ? '✓' : ''}</span><span class="st">${esc(stTitle(s))}${s.sub ? `<small>${esc(typeof s.sub === 'function' ? s.sub(d) : s.sub)}</small>` : ''}</span></button>`; }).join('')}</div>
      <div class="card stepcard"><div class="stephead"><div><div class="muted small">Schritt ${i + 1} von ${list.length}</div><h2>${esc(stTitle(st))}</h2>${st.intro ? `<p class="muted just" style="margin:6px 0 0">${typeof st.intro === 'function' ? st.intro(d) : st.intro}</p>` : ''}</div></div>
      ${body}
      <div class="stepfoot">${prev ? `<button class="btn" data-go="${prev.id}">${ICON.left}Zurück</button>` : '<span></span>'}${next ? `<button class="btn primary" data-go="${next.id}">Weiter${next.phase !== st.phase ? ': ' + ['', 'Planung', 'Anmeldung', 'Fahrt', 'Abrechnung'][next.phase] : ''}${ICON.right}</button>` : `<button class="btn primary" data-act="export">${ICON.down}Excel speichern</button>`}</div></div></div>`;
  }
  $('#main').innerHTML = h;
  window.scrollTo(0, sy);
  const act = $('.steps button.active'); if (act && act.parentElement.scrollWidth > act.parentElement.clientWidth) act.parentElement.scrollLeft = act.offsetLeft - 20;
  if (keepFocus) { const el = $(`[data-b="${CSS.escape(keepFocus)}"]`); if (el && el.type !== 'checkbox') { el.focus({ preventScroll: true }); } }
}

// ---------- Startseite ----------
function lostCard(n) {
  const last = +lsGet('fahrten-manager-last-backup') || 0;
  return `<div class="msg warn lost" style="margin-bottom:24px;padding:16px 18px"><div><b style="font-size:1.05rem">Daten fehlen</b>
    <p class="just" style="margin:6px 0 0">Auf diesem Gerät ${n === 1 ? 'war zuletzt 1 Fahrt' : `waren zuletzt ${n} Fahrten`} gespeichert – jetzt ist der Speicher der App leer. Das passiert, wenn der Browser die Website-Daten gelöscht hat. Mit dem letzten Backup${last ? ` (vom ${new Date(last).toLocaleDateString('de-DE')})` : ''} ist alles wieder da; ohne Backup lässt sich jede Fahrt aus ihrer Excel-Datei neu öffnen.</p>
    <div class="flex" style="margin-top:12px"><button class="btn primary" data-act="lostRestore">Backup laden …</button><button class="btn" data-act="lostDismiss">Ausblenden</button></div></div></div>`;
}
ACT.lostRestore = () => $('#fileIn').click();
ACT.lostDismiss = async () => { await STORE.setCount(0); renderHome(); };
async function renderHome() {
  CUR = null; CALC = null; document.documentElement.classList.remove('in-trip'); $('#topTrip').classList.add('hide'); $('#exportBtn').classList.add('hide');
  const trips = (await DB.all('trips')).sort((a, b) => (b.updated || 0) - (a.updated || 0));
  const hasVorlage = !!(await DB.get('files', 'vorlage'));
  const vorher = trips.length ? 0 : await STORE.getCount();
  if (trips.length) STORE.setCount(trips.length);
  let h = (vorher ? lostCard(vorher) : '') + `<h1>Meine Fahrten</h1><p class="sub">Der Assistent führt Schritt für Schritt durch Planung, Anmeldung, Zahlungen und Abrechnung – und füllt dabei die Excel-Planungsdatei der Schule aus. Alle Daten bleiben auf diesem Gerät.</p>
  <div class="grid g2" style="margin-bottom:24px">
    <div class="drop" id="drop" data-act="pick"><svg class="hi" style="width:30px;height:30px;color:var(--ui)" viewBox="0 0 24 24"><path d="M12 20V9M7 13l5-5 5 5M5 4h14"/></svg><b>Planungsdatei öffnen</b><span class="muted small">Excel-Datei (Schulfahrtentool) hierher ziehen oder antippen.<br>Auch eine schon ausgefüllte Datei oder eine Sicherung (.fahrt) lässt sich öffnen.</span></div>
    <div class="card"><h2>Neue Fahrt ohne Datei</h2><p class="muted small just">${hasVorlage ? 'Auf diesem Gerät ist eine leere Vorlage gespeichert. Damit lässt sich sofort eine neue Fahrt anlegen.' : 'Sobald einmal eine leere Planungsdatei geöffnet wurde, merkt sich die App diese Vorlage. Danach lassen sich neue Fahrten auch ohne Datei anlegen.'}</p>
    <button class="btn${hasVorlage ? ' primary' : ''}" data-act="newFromVorlage"${hasVorlage ? '' : ' disabled'}>${ICON.plus}Neue Fahrt anlegen</button></div>
  </div>`;
  if (trips.length) {
    h += `<div class="trips">${trips.map(t => { const p = progress(t.d);
      return `<div class="card trip" data-act="open" data-id="${t.id}"><div class="flex" style="justify-content:space-between"><h2 style="margin:0">${esc(tripName(t))}</h2><button class="x" data-act="delTrip" data-id="${t.id}" title="Fahrt löschen">${ICON.trash}</button></div>
      <div class="muted small">${t.d.von ? fmtDate(t.d.von) + (t.d.bis && t.d.bis !== t.d.von ? ' – ' + fmtDate(t.d.bis) : '') : 'Datum noch offen'}${t.d.klassen ? ' · ' + esc(t.d.klassen) : ''}</div>
      <div class="phbars">${p.map((x, i) => `<div><div class="bar"><i style="width:${Math.round(x * 100)}%"></i></div>${['Planung', 'Anmeldung', 'Fahrt', 'Abrechnung'][i]}</div>`).join('')}</div>
      <div class="muted tiny">Datei: ${esc(t.fileName || '–')} · zuletzt geändert ${new Date(t.updated || t.created).toLocaleDateString('de-DE')}</div></div>`; }).join('')}</div>`;
  } else h += `<div class="card"><h2>So geht’s</h2><ol class="just" style="margin:8px 0 0;padding-left:20px;line-height:1.7">
    <li>Die Planungsdatei der Fahrt öffnen (die Excel-Datei aus dem Fahrtenordner).</li>
    <li>Der Assistent stellt die Fragen der Reihe nach und rechnet sofort mit den Formeln der Datei.</li>
    <li>Elternbriefe zum Kopieren für IServ, Einverständniserklärung zum Drucken.</li>
    <li>„Excel speichern“ liefert genau diese Datei zurück – ausgefüllt. Excel rechnet beim Öffnen alles neu.</li></ol></div>`;
  $('#main').innerHTML = h;
  const drop = $('#drop');
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => { const f = e.dataTransfer.files[0]; if (f) openFile(f); });
}
function progress(d) { return [1, 2, 3, 4].map(ph => { const list = VSTEPS(d).filter(s => s.phase === ph); if (!list.length) return 0; const saved = CUR; return list.filter(s => { try { return s.status && s.status(d) === 'done'; } catch (e) { return false; } }).length / list.length; }); }

// ---------- Dateien öffnen ----------
$('#fileIn').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) openFile(f); });
async function openFile(f) {
  try {
    const buf = await f.arrayBuffer();
    if (/\.(html?)$/i.test(f.name) || new Uint8Array(buf)[0] === 0x3c) { const m = new TextDecoder().decode(buf).match(/<script id="fmbk" type="application\/json">([\s\S]*?)<\/script>/); if (!m) throw new Error('Diese HTML-Datei enthält kein Fahrten-Manager-Backup.'); return restoreAll(JSON.parse(m[1])); }
    if (/\.(fahrt|json)$/i.test(f.name) || new Uint8Array(buf)[0] === 0x7b) { const j = JSON.parse(new TextDecoder().decode(buf)); if (j.app === 'Fahrten-Manager' && j.trips) return restoreAll(j); return restoreBackup(buf); }
    const book = await XL.load(buf);
    if (!book.byName.Kostenplan || !book.byName['TN-Verw'] || !book.byName.Angaben) { dialog('<h2>Unbekannte Datei</h2><p>Diese Excel-Datei sieht nicht wie das Schulfahrtentool aus (Blätter „Kostenplan“, „Angaben“, „TN-Verw“ fehlen).</p>'); return; }
    const ver = (book.cells.Checkliste && book.cells.Checkliste.get('E2') || {}).v || '';
    const d = MODEL.readState(book);
    const empty = !d.ziel && !d.art && !d.schueler.length && !d.ausgaben.length;
    if (empty) await DB.put('files', 'vorlage', buf);
    const trip = { id: MODEL.uid(), fileName: f.name, version: ver, created: Date.now(), updated: Date.now(), d };
    await DB.put('files', trip.id, buf); await DB.put('trips', trip.id, trip);
    await openTrip(trip.id);
    if (ver && !/2\.1/.test(ver)) dialog(`<h2>Andere Version der Vorlage</h2><p class="just">Die App kennt die Vorlage „Version 2.1“. Diese Datei meldet „${esc(ver)}“. Die App rechnet trotzdem mit den Formeln dieser Datei; bitte die gespeicherte Excel-Datei aber besonders sorgfältig prüfen.</p>`);
    else toast(empty ? 'Leere Planungsdatei geöffnet – Vorlage auf diesem Gerät gemerkt' : 'Ausgefüllte Datei eingelesen');
  } catch (e) { console.error(e); dialog(`<h2>Datei nicht lesbar</h2><p>${esc(e.message)}</p>`); }
}
async function openTrip(id) {
  STORE.persist();
  const trip = await DB.get('trips', id), buf = await DB.get('files', id);
  if (!trip || !buf) { toast('Fahrt nicht gefunden'); return; }
  const book = await XL.load(buf);
  trip.d = Object.assign(MODEL.blank(), trip.d);
  CUR = { trip, book }; CALC = null;
  VIEW = { phase: 'cockpit' }; render(); window.scrollTo({ top: 0 });
}

// ---------- Excel speichern ----------
function download(bytes, name, type) {
  const blob = new Blob([bytes], { type: type || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
async function exportExcel(extra, name) {
  const d = CUR.trip.d; CALC = null;
  const c = MODEL.calc(CUR.book, d, extra);
  const bytes = await XL.write(CUR.book, c.edits);
  download(bytes, name || CUR.trip.fileName || (tripName(CUR.trip) + '.xlsx'));
  if (!extra) { d.done.lastExport = todayIso(); dirty(); }
  toast('Excel-Datei gespeichert. Excel rechnet beim Öffnen alles neu.', 4000);
}
ACT.export = () => exportExcel();
$('#exportBtn').onclick = () => exportExcel();
ACT.pick = () => $('#fileIn').click();
ACT.open = (el, e) => { if (e.target.closest('[data-act="delTrip"]')) return; openTrip(el.dataset.id); };
ACT.delTrip = async (el, e) => { e.stopPropagation(); const t = await DB.get('trips', el.dataset.id);
  dialog(`<h2>Fahrt löschen?</h2><p>„${esc(tripName(t))}“ wird mit allen Angaben von diesem Gerät gelöscht. Die Excel-Datei im Fahrtenordner bleibt unberührt.</p><div class="flex" style="justify-content:flex-end;margin-top:16px"><button class="btn" onclick="this.closest('dialog').close()">Abbrechen</button><button class="btn primary" id="delOk">Löschen</button></div>`);
  $('#delOk').onclick = async () => { await DB.del('trips', t.id); await DB.del('files', t.id); await STORE.setCount((await DB.all('trips')).length); $('#dlg').close(); renderHome(); toast('Fahrt gelöscht'); }; };
ACT.newFromVorlage = async () => { const buf = await DB.get('files', 'vorlage'); if (!buf) return; const trip = { id: MODEL.uid(), fileName: 'Planungsdatei.xlsx', version: '', created: Date.now(), updated: Date.now(), d: MODEL.blank() };
  await DB.put('files', trip.id, buf); await DB.put('trips', trip.id, trip); await openTrip(trip.id); toast('Neue Fahrt angelegt. Den Dateinamen vergibt die App beim Speichern.'); };
ACT.copy = async (el) => { const src = document.getElementById(el.dataset.src); const t = src ? src.innerText : (el.dataset.text || ''); try { await navigator.clipboard.writeText(t); toast('Kopiert'); } catch (e) { const r = document.createRange(); r.selectNodeContents(src); const s = getSelection(); s.removeAllRanges(); s.addRange(r); document.execCommand('copy'); toast('Kopiert'); } };

// ---------- Sicherung (.fahrt) ----------
ACT.backup = async () => { const buf = await DB.get('files', CUR.trip.id); const b64 = btoa(Array.from(new Uint8Array(buf), c => String.fromCharCode(c)).join(''));
  download(JSON.stringify({ app: 'Fahrten-Manager', v: 1, trip: CUR.trip, file: b64 }), tripName(CUR.trip).replace(/[^\wäöüÄÖÜß .-]/g, '') + '.fahrt', 'application/json'); toast('Sicherung gespeichert'); };
async function restoreBackup(buf) {
  const j = JSON.parse(new TextDecoder().decode(buf)); if (j.app !== 'Fahrten-Manager') throw new Error('Keine Sicherung des Fahrten-Managers');
  const bin = atob(j.file), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const trip = j.trip; const exists = await DB.get('trips', trip.id); if (exists) trip.id = MODEL.uid();
  await DB.put('files', trip.id, u.buffer); await DB.put('trips', trip.id, trip); await openTrip(trip.id); toast('Sicherung wiederhergestellt');
}
ACT.reimport = () => { dialog(`<h2>Excel-Datei neu einlesen</h2><p class="just">Liest eine (z. B. in Excel geänderte) Planungsdatei dieser Fahrt neu ein. Alle Angaben in der App werden durch die Werte aus der Datei ersetzt; die Häkchen „erledigt“ bleiben erhalten.</p><div class="flex" style="justify-content:flex-end;margin-top:16px"><button class="btn" onclick="this.closest('dialog').close()">Abbrechen</button><button class="btn primary" id="reOk">Datei wählen …</button></div>`);
  $('#reOk').onclick = () => { $('#dlg').close(); const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.xlsx'; inp.onchange = async () => { const f = inp.files[0]; if (!f) return; const buf = await f.arrayBuffer(); const book = await XL.load(buf); const d = MODEL.readState(book); d.done = CUR.trip.d.done; CUR.trip.d = d; CUR.trip.fileName = f.name; CUR.book = book; await DB.put('files', CUR.trip.id, buf); dirty(); render(); toast('Datei neu eingelesen'); }; inp.click(); }; };

// ---------- Hilfe ----------
$('#homeBtn').onclick = $('#brand').onclick = () => { if (CUR) { saveTrip(); } VIEW = { phase: 'home' }; renderHome(); };

$('#appVer').textContent = (VERSION_FALLBACK / 100).toFixed(2);

// ---------- Farbgestaltung (Logo antippen) – wie im Classroom-Manager ----------
const PALETTES={blue:{label:'Blau',accent:'#2f5f9b',dark:'#244c80',bg:'#f6f8fc',pale:'#eaf0fa',tabs:'#e7edf6',line:'#dce3ef',border:'#a8bdd8',ink:'#243247',muted:'#66758a'},green:{label:'Grün',accent:'#146f5b',dark:'#105846',bg:'#f3f6f2',pale:'#e7f1ec',tabs:'#e5ebe6',line:'#dce4df',border:'#9fbdaf',ink:'#24312d',muted:'#697873'},orange:{label:'Orange',accent:'#ad6229',dark:'#8d4d20',bg:'#fcf8f4',pale:'#f8eddf',tabs:'#f2e8dd',line:'#eadfd3',border:'#d4b18d',ink:'#3b3027',muted:'#827365'},lavender:{label:'Lavendel',accent:'#6b66a6',dark:'#514d83',bg:'#f8f7fc',pale:'#eeecfa',tabs:'#e9e6f5',line:'#dfdced',border:'#b5afd6',ink:'#302e43',muted:'#77738e'},grey:{label:'Grau',accent:'#58616d',dark:'#424a55',bg:'#f7f8f9',pale:'#eceff2',tabs:'#e7eaee',line:'#dce0e5',border:'#b1bac5',ink:'#293039',muted:'#69737e'},yellow:{label:'Gelb',accent:'#826411',dark:'#664e0b',bg:'#fcfbf3',pale:'#f8f0cb',tabs:'#f1ebd2',line:'#e7e1c7',border:'#c7b66e',ink:'#373222',muted:'#787055'},purple:{label:'Lila',accent:'#76529a',dark:'#5d3e7e',bg:'#f9f6fc',pale:'#f0e9f8',tabs:'#ece5f2',line:'#e3dbea',border:'#bba5d1',ink:'#332b40',muted:'#796c87'},teal:{label:'Petrol',accent:'#286d78',dark:'#1e545e',bg:'#f3f9fa',pale:'#e3f0f2',tabs:'#e0ecef',line:'#d5e4e7',border:'#94b8bf',ink:'#24383d',muted:'#617d83'},rose:{label:'Rosé',accent:'#9b5270',dark:'#7e3e59',bg:'#fcf6f8',pale:'#f7e7ee',tabs:'#f1e3e9',line:'#ead9e1',border:'#cfa1b5',ink:'#402b34',muted:'#876d78'}};
const PAL_KEY='fahrten-manager-palette',THEME_KEY='fahrten-manager-theme';
// Speicher-Regel: Die Daten liegen in der eigenen IndexedDB „fahrten-manager“. Im localStorage stehen höchstens
// winzige Einstellungen, und zwar nur unter eigenen Schlüsseln mit Präfix „fahrten-manager-“. Schlüssel anderer Apps
// derselben Adresse (classroom-, notenrechner-, sitzplan…, finanz-manager- …) werden nie gelesen, geschrieben oder gelöscht.
const OWN_PREFIX='fahrten-manager-',OWN=k=>typeof k==='string'&&k.startsWith(OWN_PREFIX);
const lsGet=k=>{if(!OWN(k))return null;try{return localStorage.getItem(k)}catch(e){return null}},lsSet=(k,v)=>{if(!OWN(k))return;try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};
// Einstellungen, die ein Backup mitnimmt (nur diese, nur eigene)
const SETTINGS_KEYS=['fahrten-manager-palette','fahrten-manager-theme'];
const STORE=(()=>{
  // Einmalige Umstellung alter eigener Schlüssel (frühere Versionen nutzten „fahrten-…“ ohne „-manager“):
  // kopieren → nachlesen und vergleichen → erst dann den alten Eintrag löschen.
  const LEGACY={'fahrten-help-seen':'fahrten-manager-help-seen','fahrten-help-news-seen':'fahrten-manager-help-news-seen'};
  function move(st,a,b,rep){let v;try{v=st.getItem(a)}catch(e){return}if(v==null)return;
    try{const had=st.getItem(b);if(had==null)st.setItem(b,v);const now=st.getItem(b);
      // geprüft: neuer Eintrag ist da (gleicher Wert oder schon vorher von einer neueren Version gesetzt) → alten löschen
      if(now!=null&&(now===v||had!=null)){st.removeItem(a);rep.moved++}else rep.kept++}catch(e){rep.kept++}}
  function migrate(){const rep={moved:0,kept:0};
    for(const[a,b]of Object.entries(LEGACY))try{move(localStorage,a,b,rep)}catch(e){}
    try{move(sessionStorage,'fahrten-update-later','fahrten-manager-update-later',rep)}catch(e){}
    return rep}
  // Dauerhaften Speicher anfragen, damit der Browser die Fahrten nicht bei Platzmangel von selbst löscht.
  async function persist(){try{if(!navigator.storage||!navigator.storage.persist)return null;if(await navigator.storage.persisted())return true;return await navigator.storage.persist()}catch(e){return null}}
  async function info(){try{const[p,e]=await Promise.all([navigator.storage&&navigator.storage.persisted?navigator.storage.persisted():null,navigator.storage&&navigator.storage.estimate?navigator.storage.estimate():null]);return{persisted:p,usage:e&&e.usage}}catch(e){return{}}}
  function settings(){const o={};for(const k of SETTINGS_KEYS){const v=lsGet(k);if(v!=null)o[k]=v}return o}
  function restoreSettings(o){if(!o||typeof o!=='object')return 0;
    // ältere Backups: {palette, theme}
    const m=Object.assign({},o.palette!=null?{'fahrten-manager-palette':o.palette}:{},o.theme!=null?{'fahrten-manager-theme':o.theme}:{},o);let n=0;
    for(const k of SETTINGS_KEYS)if(typeof m[k]==='string'&&m[k].length<40&&lsGet(k)==null){lsSet(k,m[k]);n++}return n}
  // Merker „auf diesem Gerät lagen schon Fahrten“ – doppelt abgelegt (localStorage + eigener Cache), damit eine
  // plötzlich leere Datenbank auffällt, auch wenn nur einer der beiden Speicher gelöscht wurde.
  const MK='fahrten-manager-zuletzt-fahrten',MC='fahrten-manager-merker',MU='./__merker__';
  async function setCount(n){n=Math.max(0,n|0);lsSet(MK,String(n));try{const c=await caches.open(MC);await c.put(MU,new Response(JSON.stringify({n,t:Date.now()})))}catch(e){}}
  async function getCount(){let a=+lsGet(MK)||0,b=0;try{const c=await caches.open(MC),r=await c.match(MU);if(r)b=+(await r.json()).n||0}catch(e){}return Math.max(a,b)}
  return{migrate,persist,info,settings,restoreSettings,setCount,getCount}
})();
STORE.migrate();
const curPalette=()=>PALETTES[lsGet(PAL_KEY)]?lsGet(PAL_KEY):'blue';
const curAppearance=()=>{const v=lsGet(THEME_KEY);return v==='light'||v==='dark'?v:'auto'};
function applyTheme(){const p=PALETTES[curPalette()],st=document.documentElement.style;
  const ap=curAppearance();if(ap==='auto')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=ap;
  const dark=ap==='dark'||(ap==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);
  [['--ui',p.accent],['--ui-dark',p.dark],['--ui-border',p.border]].forEach(([k,v])=>st.setProperty(k,v));
  [['--ui-bg',p.bg],['--ui-pale',p.pale],['--ui-tabs',p.tabs],['--ui-line',p.line],['--ui-ink',p.ink],['--ui-muted',p.muted]].forEach(([k,v])=>dark?st.removeProperty(k):st.setProperty(k,v));
  document.querySelectorAll('meta[name="theme-color"]').forEach(m=>m.setAttribute('content',dark?'#191919':'#ffffff'));}
applyTheme();matchMedia('(prefers-color-scheme: dark)').addEventListener('change',applyTheme);
if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)document.documentElement.classList.add('standalone');
const verLabel=n=>(n/100).toFixed(2);
{const menu=document.createElement('div');menu.className='theme-menu';menu.hidden=true;menu.setAttribute('role','dialog');menu.setAttribute('aria-label','Farbgestaltung');document.body.append(menu);
  const btn=$('#appIcon');
  const close=()=>{menu.hidden=true;removeEventListener('pointerdown',off,true);removeEventListener('keydown',escK,true)},off=e=>{if(!menu.contains(e.target)&&!btn.contains(e.target))close()},escK=e=>{if(e.key==='Escape')close()};
  function fill(){const ap=curAppearance(),pal=curPalette();
    menu.innerHTML=`<h4>Farbgestaltung</h4><div class="appearance-row"><span>Erscheinungsbild</span><div class="appearance-seg" role="radiogroup">${[['light','Hell'],['auto','Automatisch'],['dark','Dunkel']].map(([k,l])=>`<button type="button" role="radio" data-appearance="${k}" aria-checked="${k===ap}"${k==='auto'?' title="Wie in den Systemeinstellungen"':''}>${l}</button>`).join('')}</div></div>
    <div class="theme-choices">${Object.entries(PALETTES).map(([k,p])=>`<button type="button" data-pal="${k}" aria-pressed="${k===pal}"><span class="theme-preview" style="--pa:${p.accent};--pb:${p.bg};--pp:${p.pale};--pt:${p.tabs};--pl:${p.line};--pm:${p.muted}"><span class="tp-head"><span class="tp-logo"></span><span class="tp-title"></span><span class="tp-action"></span></span><span class="tp-content"><span class="tp-tabs"><i></i><i></i><i></i></span><span class="tp-card"><span class="tp-th"></span><span class="tp-row"><i></i><i></i></span><span class="tp-row"><i></i><i></i></span></span></span></span>${p.label}</button>`).join('')}</div>
    <div class="tm-foot"><span class="tm-v"><b>Version ${verLabel(VERSION_FALLBACK)}</b><small class="tm-s"></small></span><button type="button" class="tm-upd">Nach Updates suchen</button></div>`;
    menu.querySelectorAll('[data-appearance]').forEach(b=>b.onclick=()=>{lsSet(THEME_KEY,b.dataset.appearance==='auto'?null:b.dataset.appearance);applyTheme();fill()});
    menu.querySelectorAll('[data-pal]').forEach(b=>b.onclick=()=>{lsSet(PAL_KEY,b.dataset.pal);applyTheme();fill()});
    const b=menu.querySelector('.tm-upd'),msg=menu.querySelector('.tm-s');let found=0;
    b.onclick=async()=>{if(found){b.disabled=true;b.textContent='Wird geladen …';UPD.update();return}b.disabled=true;b.textContent='Suche …';msg.className='tm-s';msg.textContent='';
      try{const r=await UPD.remote();if(!r)throw 0;if(r>VERSION_FALLBACK){found=r;msg.textContent='Version '+verLabel(r)+' verfügbar';msg.classList.add('new');b.textContent='Jetzt aktualisieren';b.classList.add('pri')}else{msg.textContent='✓ Aktuell';msg.classList.add('ok');b.textContent='Nach Updates suchen'}}
      catch(e){msg.textContent='Keine Verbindung';msg.classList.add('err');b.textContent='Nach Updates suchen'}b.disabled=false}}
  btn.onclick=()=>{if(!menu.hidden){close();return}fill();const r=btn.getBoundingClientRect();menu.hidden=false;menu.style.left=Math.max(8,Math.min(r.left,innerWidth-menu.offsetWidth-8))+'px';menu.style.top=(r.bottom+8)+'px';addEventListener('pointerdown',off,true);addEventListener('keydown',escK,true)};}

// ---------- Update-Hinweis (wie im Classroom-Manager) ----------
// Prüft beim Öffnen, beim Zurückkehren ins Fenster und alle 30 Minuten, ob auf dem Server eine neuere Version liegt (VERSION in sw.js).
// Dann erscheint oben „Neue Version … verfügbar“ mit „Jetzt aktualisieren“ und „Später“. Es wird nie ungefragt neu geladen.
const UPD=(()=>{
  const mine=VERSION_FALLBACK;let checking=false,last=0;
  async function remote(){const r=await fetch('sw.js?update-check='+Date.now(),{cache:'no-store'});if(!r.ok)return 0;const m=/VERSION\s*=\s*(\d+)/.exec(await r.text());return m?+m[1]:0}
  async function update(){const bar=$('.update-banner');if(bar){bar.querySelector('.cu-now').disabled=true;bar.querySelector('.cu-text').textContent='Neue Version wird geladen …'}
    try{await saveTrip()}catch(e){}
    try{const reg=await navigator.serviceWorker?.getRegistration();if(reg){await reg.update();const sw=reg.installing||reg.waiting;
      if(sw)await new Promise(res=>{const t=setTimeout(res,8000);navigator.serviceWorker.addEventListener('controllerchange',()=>{clearTimeout(t);res()},{once:true});sw.addEventListener('statechange',()=>{if(sw.state==='activated'){clearTimeout(t);res()}})})}}catch(e){}
    location.reload()}
  const later=n=>{try{return sessionStorage.getItem('fahrten-manager-update-later')===String(n)}catch(e){return false}};
  function show(n){if(later(n))return;let bar=$('.update-banner');
    if(!bar){bar=document.createElement('div');bar.className='update-banner';bar.setAttribute('role','status');bar.innerHTML='<span class="cu-text"></span><span class="cu-actions"><button type="button" class="cu-now">Jetzt aktualisieren</button><button type="button" class="cu-later">Später</button></span>';
      bar.querySelector('.cu-later').onclick=()=>{try{sessionStorage.setItem('fahrten-manager-update-later',bar.dataset.version)}catch(e){}bar.remove()};bar.querySelector('.cu-now').onclick=update;$('header.top').after(bar)}
    bar.dataset.version=String(n);bar.querySelector('.cu-text').innerHTML=`Neue <b>Version ${verLabel(n)}</b> verfügbar (installiert: Version ${verLabel(mine)}). Deine Daten bleiben erhalten.`}
  async function check(){if(checking||document.visibilityState!=='visible'||Date.now()-last<60000)return;checking=true;last=Date.now();
    try{const r=await remote();if(r&&r>mine)show(r);else $('.update-banner')?.remove()}catch(e){}finally{checking=false}}
  if(location.protocol!=='file:'&&'fetch' in window){
    // Nach einem Update einmal kurz „Aktualisiert auf Version …“ zeigen
    setTimeout(()=>{try{const K='fahrten-manager-last-version',seen=+lsGet(K)||0;lsSet(K,String(mine));if(!seen||mine<=seen)return;
      const t=document.createElement('div');t.className='cu-done';t.setAttribute('role','status');t.innerHTML=`<span>✓ Aktualisiert auf <b>Version ${verLabel(mine)}</b></span><button type="button" class="cu-news">Was ist neu?</button><button type="button" class="cu-x" aria-label="Hinweis schließen">✕</button>`;document.body.append(t);
      const close=()=>{t.classList.add('cu-out');setTimeout(()=>t.remove(),250)};t.querySelector('.cu-x').onclick=close;t.querySelector('.cu-news').onclick=()=>{close();HELP.open('neu')};setTimeout(close,12000)}catch(e){}},1500);
    setTimeout(check,4000);setInterval(check,30*60000);document.addEventListener('visibilitychange',check);addEventListener('focus',check)}
  return {remote,update,check};
})();
