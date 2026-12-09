// ---------- Datenmodell der Fahrt <-> Eingabezellen der Excel-Vorlage ----------
const MODEL = (() => {
  const RANGE = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const uid = () => Math.random().toString(36).slice(2, 10);
  const LISTS = {
    art: ['Klassenfahrt', 'Skifahrt', 'Kursfahrt', 'Studienfahrt', 'Schüleraustausch', 'Exkursion', 'Kennenlerntage', 'Probentage', 'Berufsorientierungstage', 'OLMUN', 'RoboCup', 'Sonstiges'],
    kostenart: ['Fk', 'Ü', 'Nk', 'RRV', 'P', 'Fk/Ü', 'Fk/Nk', 'Ü/Nk'],
    praep: ['nach', 'zur', 'zum', 'zu den'],
    land: ['Inland', 'Niederlande', 'Ausland (nicht NL)'],
    ausweis: ['Personalausweis', 'Reisepass', 'wird nicht benötigt'],
    orga: ['Reiseunternehmen', 'eigene Organisation', 'Mischform'],
    befoerderung: ['Bus', 'Bahn', 'ÖPNV', 'Auto', 'Flug', 'eigene Anreise'],
    unterkunft: ['Hotel', 'Jugendherberge', 'Jugendgästehaus', 'Sportschule', 'Hostel', 'Selbstversorgerhaus'],
    verpflegung: ['ohne', 'Frühstück', 'Halbpension(F/M)', 'Halbpension(F/A)', 'Vollpension'],
    mahlzeit: ['keine', 'Frühstück', 'Mittagessen', 'Abendessen'],
    geschlecht: ['männlich', 'weiblich', 'divers'],
  };
  const KOSTENART_TEXT = { Fk: 'Fahrtkosten', 'Ü': 'Übernachtung', Nk: 'Nebenkosten (Eintritte, Führungen …)', RRV: 'Reiserücktrittsversicherung', P: 'Pauschalreise (Fahrt + Übernachtung + Nebenkosten)', 'Fk/Ü': 'Pauschale Fahrt + Übernachtung', 'Fk/Nk': 'Pauschale Fahrt + Nebenkosten', 'Ü/Nk': 'Pauschale Übernachtung + Nebenkosten' };

  function blank() {
    return {
      art: '', ziel: '', praep: 'nach', klassen: '', von: '', bis: '', land: '', susM: null, susW: null,
      einnahmen: [], ausgaben: [], eintritte: '', beitrag: null,
      rrv: '', raten: '', alternativ: '', rate1: null, ziel1: '', ziel2: '',
      fahrrad: 'nein', schwimmen: 'nein', ausweis: '', versKarte: '', orga: '', angebote: '', anbieter: '', befoerderung: '',
      unterkunftArt: '', unterkunftName: '', stadtteil: '', verpflegung: '', ersteMahlzeit: '', letzteMahlzeit: '',
      handtuecher: '', bettwaesche: '', stadtfuehrung: '', eintrittLeistung: '',
      gruppen: [], personen: [], weitereLk: null, lkM: null, lkW: null,
      frist1: '', zeitBeginn: '', ustdBeginn: '', zeitEnde: '', ustdEnde: '', sonstigeArt: '',
      stichtag: '', rate3: null, schueler: [],
      abrKopf: null, abrSusM: null, abrSusW: null, abrLkM: null, abrLkW: null, abrEinnahmen: null, abrAusgaben: null, abrEintritte: '', kontostand: null,
      frist3: '', mittel: null, lkVollRueck: null, zahlungszielLk: '',
      rkrPerson: '', genehmigtAm: '', grenzeHinOrt: '', grenzeRueckOrt: '', grenzeHinZeit: '', grenzeRueckZeit: '', zuschussVon: '', altBerechnung: 'nein', verzicht: false, rkrOrtDatum: '',
      done: {}, notizen: '', tagAus: '', lkZahlen: '', titel: '',
    };
  }

  // ---- Hilfen ----
  const n = v => (v === '' || v == null || isNaN(+v)) ? '' : +v;
  const D = iso => iso ? XL.dateToSerial(iso) : '';
  const T = t => t ? XL.timeToSerial(t) : '';
  const s = v => v == null ? '' : String(v);
  const personById = (d, id) => d.personen.find(p => p.id === id);
  const anredeName = p => p ? [p.anrede, p.titel, p.nachname].filter(Boolean).join(' ') : '';
  const gender = p => p.anrede === 'Herr' ? 'männlich' : p.anrede === 'Frau' ? 'weiblich' : (p.geschlecht || '');
  // Reihenfolge der Aufsichtspersonen wie in GenehmigungDR/SammelAbr: Gruppe 1 (1., 2.), Gruppe 2 (1., 2.) …
  function aufsicht(d) { const out = []; d.gruppen.slice(0, 5).forEach(g => { const a = personById(d, g.lk1), b = personById(d, g.lk2); if (a) out.push(a); if (b) out.push(b); }); return out; }
  function verantwortlich(d) { const g = d.gruppen.find(g => personById(d, g.lk1)); return g ? personById(d, g.lk1) : d.personen[0]; }
  function alleLk(d) { const a = aufsicht(d); d.personen.forEach(p => { if (!a.includes(p)) a.push(p); }); return a; }
  const lkCount = (d, g) => alleLk(d).filter(p => gender(p) === g).length;
  function weitereKuerzel(d) { if (d.weitereLk != null) return d.weitereLk; const v = verantwortlich(d); return alleLk(d).filter(p => p !== v).map(p => p.kuerzel || p.nachname).filter(Boolean).join(', '); }
  const reisende = d => d.schueler.filter(x => x.teilnahme !== 'Storno' && x.teilnahme !== 'Erstattung');

  function kopf(d) {
    const v = verantwortlich(d);
    return { lk: v ? v.nachname : '', weitere: weitereKuerzel(d), klassen: d.klassen, art: d.art, ziel: d.ziel, von: d.von, bis: d.bis };
  }
  const abrKopf = d => Object.assign(kopf(d), d.abrKopf || {});
  const abrSus = (d, g) => { const k = g === 'männlich' ? 'abrSusM' : 'abrSusW'; if (d[k] != null) return d[k]; if (!d.schueler.length) return g === 'männlich' ? d.susM : d.susW; return reisende(d).filter(x => x.geschlecht === g).length; };
  const lkFrei = d => d.lkZahlen === 'nein';
  const abrLk = (d, g) => { const k = g === 'männlich' ? 'abrLkM' : 'abrLkW'; return d[k] != null ? d[k] : (lkFrei(d) ? 0 : lkCount(d, g)); };
  const abrEin = d => d.abrEinnahmen || d.einnahmen;
  const abrAus = d => d.abrAusgaben || d.ausgaben;

  // ---------- Export: Zustand -> Zellwerte ----------
  function buildEdits(d, extra) {
    const E = {}; const put = (sh, ref, v) => { (E[sh] = E[sh] || new Map()).set(ref, v); };
    const k = kopf(d), v = verantwortlich(d), ap = aufsicht(d);
    // Kostenplan
    const KP = 'Kostenplan';
    put(KP, 'C4', k.lk); put(KP, 'G4', k.weitere); put(KP, 'C5', s(d.klassen)); put(KP, 'C6', s(d.art)); put(KP, 'G6', s(d.ziel));
    put(KP, 'E7', D(d.von)); put(KP, 'G7', D(d.bis)); put(KP, 'E9', n(d.susM)); put(KP, 'F9', n(d.susW));
    if (lkFrei(d)) { put(KP, 'E10', 0); put(KP, 'F10', 0); } else { put(KP, 'E10', d.lkM != null ? n(d.lkM) : (lkCount(d, 'männlich') || '')); put(KP, 'F10', d.lkW != null ? n(d.lkW) : (lkCount(d, 'weiblich') || '')); }
    put(KP, 'E13', n(d.beitrag));
    tableKosten(put, KP, d.einnahmen, d.ausgaben);
    put(KP, 'C41', s(d.eintritte));
    // Angaben
    const AN = 'Angaben';
    const map = { G5: 'rrv', B7: 'praep', G9: 'raten', G12: 'alternativ', C23: 'fahrrad', G23: 'schwimmen', B25: 'land', E25: 'ausweis', B27: 'versKarte', E27: 'orga', B29: 'angebote', E29: 'anbieter', B31: 'befoerderung', E31: 'unterkunftName', B33: 'unterkunftArt', E33: 'stadtteil', B35: 'verpflegung', G35: 'ersteMahlzeit', G36: 'letzteMahlzeit', C38: 'handtuecher', G38: 'bettwaesche', C39: 'stadtfuehrung', G39: 'eintrittLeistung' };
    for (const [ref, key] of Object.entries(map)) put(AN, ref, s(d[key]));
    put(AN, 'E15', n(d.rate1)); put(AN, 'G15', D(d.ziel1)); put(AN, 'G18', D(d.raten === 'ja' ? d.ziel2 : ''));
    RANGE(0, 4).forEach(i => { const g = d.gruppen[i] || {}; const r = 42 + i; put(AN, 'A' + r, s(g.klasse)); put(AN, 'B' + r, anredeName(personById(d, g.lk1))); put(AN, 'E' + r, anredeName(personById(d, g.lk2))); });
    put('Elternbrief1', 'C3', D(d.frist1));
    // GenehmigungDR
    const G = 'GenehmigungDR';
    put(G, 'L9', s(d.sonstigeArt)); put(G, 'E11', T(d.zeitBeginn)); put(G, 'G11', s(d.ustdBeginn)); put(G, 'E12', T(d.zeitEnde)); put(G, 'G12', s(d.ustdEnde));
    RANGE(0, 4).forEach(i => { const g = d.gruppen[i] || {}, r = 22 + i, a = personById(d, g.lk1), b = personById(d, g.lk2);
      put(G, 'E' + r, a && a.keineAussetzung ? 'x' : ''); put(G, 'F' + r, a && a.bp ? 'x' : ''); put(G, 'M' + r, b && b.keineAussetzung ? 'x' : ''); put(G, 'O' + r, b && b.bp ? 'x' : ''); });
    // TN-Verw
    const TV = 'TN-Verw';
    put(TV, 'G4', D(d.stichtag || d.von));
    const lks = alleLk(d).slice(0, 10);
    RANGE(0, 9).forEach(i => { const p = lks[i], r = 6 + i; put(TV, 'C' + r, p ? s(p.nachname) : ''); put(TV, 'D' + r, p ? s(p.vorname) : ''); put(TV, 'E' + r, p ? gender(p) : ''); put(TV, 'F' + r, p ? D(p.geb) : ''); });
    if (extra && extra.rates) { put(TV, 'K7', extra.rates.r1 === '' ? '' : extra.rates.r1); put(TV, 'L7', extra.rates.r2 === '' ? '' : extra.rates.r2); }
    put(TV, 'M7', n(d.rate3));
    RANGE(0, 184).forEach(i => { const x = d.schueler[i], r = 19 + i;
      if (!x) { ['C', 'D', 'E', 'F', 'G', 'J', 'K', 'L', 'M', 'O', 'Q', 'S', 'T'].forEach(c => put(TV, c + r, '')); return; }
      put(TV, 'C' + r, s(x.name)); put(TV, 'D' + r, s(x.vorname)); put(TV, 'E' + r, s(x.geschlecht)); put(TV, 'F' + r, s(x.klasse)); put(TV, 'G' + r, D(x.geb));
      put(TV, 'J' + r, x.but ? 'ja' : ''); put(TV, 'K' + r, n(x.e1)); put(TV, 'L' + r, n(x.e2)); put(TV, 'M' + r, n(x.e3)); put(TV, 'O' + r, s(x.teilnahme));
      const rk = (x.teilnahme === 'Storno' || x.teilnahme === 'Erstattung') ? '' : x.rueck;
      put(TV, 'Q' + r, rk === 'voll' ? { f: 'P' + r } : ''); put(TV, 'S' + r, rk === 'teil' ? n(x.teilSpende) : ''); put(TV, 'T' + r, rk === 'spende' ? { f: 'P' + r } : '');
    });
    // Abrechnung
    const AB = 'Abrechnung', ak = abrKopf(d);
    put(AB, 'C4', s(ak.lk)); put(AB, 'G4', s(ak.weitere)); put(AB, 'C5', s(ak.klassen)); put(AB, 'C6', s(ak.art)); put(AB, 'G6', s(ak.ziel)); put(AB, 'E7', D(ak.von)); put(AB, 'G7', D(ak.bis));
    put(AB, 'E9', n(abrSus(d, 'männlich'))); put(AB, 'F9', n(abrSus(d, 'weiblich'))); put(AB, 'E10', lkFrei(d) ? 0 : (n(abrLk(d, 'männlich')) || '')); put(AB, 'F10', lkFrei(d) ? 0 : (n(abrLk(d, 'weiblich')) || ''));
    tableKosten(put, AB, abrEin(d), abrAus(d));
    put(AB, 'C41', s(d.abrEintritte || d.eintritte)); put(AB, 'C45', n(d.kontostand));
    // Storno (Reihenfolge wie FILTER in TN-Verw)
    const st = d.schueler.filter(x => x.teilnahme === 'Storno');
    RANGE(0, 15).forEach(i => { const x = st[i], r = 29 + i; put('Storno', 'E' + r, x ? n(x.stornoRRV) : ''); put('Storno', 'F' + r, x ? n(x.stornoKosten) : ''); });
    put('Elternbrief3', 'D3', D(d.frist3));
    // Schlussabwicklung
    const SA = 'Schlussabwicklung', sch = d.schueler;
    put(SA, 'F16', n(d.mittel != null ? d.mittel : d.kontostand));
    put(SA, 'C17', n(d.lkVollRueck));
    put(SA, 'D17', sch.some(x => x.rueck) ? sch.filter(x => x.rueck === 'voll' && x.teilnahme !== 'Storno' && x.teilnahme !== 'Erstattung').length - (+d.lkVollRueck || 0) : '');
    const ok = x => x.teilnahme !== 'Storno' && x.teilnahme !== 'Erstattung'; const teil = sch.filter(x => x.rueck === 'teil' && ok(x));
    put(SA, 'D18', teil.length || ''); put(SA, 'F19', teil.length ? teil.reduce((a, x) => a + (+x.teilSpende || 0), 0) : '');
    put(SA, 'D20', sch.filter(x => x.rueck === 'spende' && ok(x)).length || '');
    put(SA, 'P25', D(d.zahlungszielLk));
    RANGE(0, 9).forEach(i => { const p = ap[i], r = 27 + i, has = p && p.rlsb != null && p.rlsb !== '';
      put(SA, 'B' + r, has ? anredeName(p) : ''); put(SA, 'D' + r, has ? { f: '$F$10' } : ''); put(SA, 'E' + r, has ? n(p.rlsb) : ''); });
    // RKR (eine Lehrkraft; weitere über eigenen Export)
    buildRKR(put, d, extra && extra.rkrId);
    return E;
  }

  function tableKosten(put, sh, ein, aus) {
    RANGE(0, 7).forEach(i => { const x = ein[i] || {}, r = 14 + i; put(sh, 'B' + r, s(x.text)); put(sh, 'C' + r, s(x.zuschuss)); put(sh, 'D' + r, n(x.gruppe)); put(sh, 'E' + r, n(x.sus)); put(sh, 'F' + r, n(x.lk)); });
    RANGE(0, 14).forEach(i => { const x = aus[i] || {}, r = 26 + i; put(sh, 'B' + r, s(x.text)); put(sh, 'C' + r, s(x.art)); put(sh, 'D' + r, x.art === 'RRV' ? '' : n(x.gruppe)); put(sh, 'E' + r, n(x.sus)); put(sh, 'F' + r, n(x.lk)); });
  }

  const IBAN_CELLS = ['A', 'B', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'Q', 'R', 'S', 'T', 'U', 'W', 'X', 'Y'];
  const BIC_CELLS = ['A', 'B', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];
  function buildRKR(put, d, id) {
    const R = 'RKR', p = personById(d, id || d.rkrPerson) || verantwortlich(d), r = (p && p.rkr) || {};
    const ak = abrKopf(d);
    put(R, 'N5', p ? [p.nachname, p.vorname, r.amt].filter(Boolean).join(', ') : '');
    put(R, 'AE6', s(r.email)); put(R, 'A8', s(r.anschrift)); put(R, 'AE8', s(r.tel));
    const iban = String(r.iban || '').replace(/\s+/g, '').toUpperCase();
    IBAN_CELLS.forEach((c, i) => { const ch = iban[i] || (i < 2 ? (i ? 'E' : 'D') : ''); put(R, c + '11', i >= 2 && ch !== '' && /\d/.test(ch) ? +ch : ch); });
    const bic = String(r.bic || '').replace(/\s+/g, '').toUpperCase();
    BIC_CELLS.forEach((c, i) => put(R, c + '14', bic[i] || ''));
    put(R, 'G15', s(r.bank));
    put(R, 'AM12', s(ak.art)); put(R, 'AM15', s(d.land)); put(R, 'AM18', s(d.abrEintritte || d.eintritte)); put(R, 'AO18', p ? (p.bp ? 'Begleitperson' : 'Aufsichtsperson') : '');
    put(R, 'AM20', s(d.verpflegung)); put(R, 'AP20', d.verpflegung === 'ohne' ? '' : s(d.ersteMahlzeit)); put(R, 'AP23', d.verpflegung === 'ohne' ? '' : s(d.letzteMahlzeit));
    const filled = !!(p && ak.von);
    put(R, 'A18', filled ? { f: 'AT6' } : ''); put(R, 'A25', filled ? { f: 'AT8' } : '');
    put(R, 'N20', D(d.genehmigtAm));
    put(R, 'W22', filled ? n(abrSus(d, 'männlich')) : ''); put(R, 'Z22', filled ? n(abrSus(d, 'weiblich')) : '');
    put(R, 'I23', filled ? s(ak.ziel) : ''); put(R, 'W25', filled ? s(d.befoerderung) : '');
    put(R, 'H28', filled ? { f: 'L65' } : ''); put(R, 'N29', filled ? { f: 'L66' } : '');
    put(R, 'N30', filled ? D(ak.von) : ''); put(R, 'N32', filled ? D(ak.bis || ak.von) : '');
    put(R, 'W31', filled ? T(d.zeitBeginn) : ''); put(R, 'W33', filled ? T(d.zeitEnde) : '');
    const aus = abrAus(d);
    put(R, 'A34', aus.some(x => x.art === 'P') ? 'X' : ''); put(R, 'A35', aus.some(x => ['Fk/Ü', 'Fk/Nk', 'Ü/Nk'].includes(x.art)) ? 'X' : '');
    put(R, 'A39', s(d.grenzeHinOrt)); put(R, 'N39', s(d.grenzeRueckOrt)); put(R, 'A41', s(d.grenzeHinZeit)); put(R, 'N41', s(d.grenzeRueckZeit));
    const zus = abrEin(d).some(x => x.zuschuss === 'ja' && (+x.gruppe || +x.sus || +x.lk));
    put(R, 'A42', filled && zus ? 'X' : ''); put(R, 'T42', filled && zus ? { f: 'L67' } : ''); put(R, 'L44', zus ? s(d.zuschussVon || abrEin(d).filter(x => x.zuschuss === 'ja').map(x => x.text).filter(Boolean).join(', ')) : '');
    put(R, 'A46', p && p.trennungsgeld ? 'X' : '');
    const vz = d.verzicht || lkFrei(d);
    put(R, 'A50', s(d.rkrOrtDatum)); put(R, 'A52', vz ? 'X' : ''); put(R, 'N52', vz ? '' : 'X');
    put(R, 'AP53', s(d.altBerechnung || 'nein'));
  }

  // ---------- Import: Zellwerte -> Zustand ----------
  function readState(book) {
    const g = (sh, ref) => { const c = book.cells[sh] && book.cells[sh].get(ref); if (!c || c.f) return c && c.f ? undefined : ''; return c.v == null ? '' : c.v; };
    const gs = (sh, ref) => { const v = g(sh, ref); return v == null ? '' : String(v); };
    const gn = (sh, ref) => { const v = g(sh, ref); return typeof v === 'number' ? v : (v === '' || v == null || isNaN(+v) ? null : +v); };
    const gd = (sh, ref) => { const v = g(sh, ref); return typeof v === 'number' ? XL.serialToDate(v) : ''; };
    const gt = (sh, ref) => { const v = g(sh, ref); return typeof v === 'number' ? XL.serialToTime(v) : ''; };
    const d = blank();
    const KP = 'Kostenplan', AN = 'Angaben';
    d.klassen = gs(KP, 'C5'); d.art = gs(KP, 'C6'); d.ziel = gs(KP, 'G6'); d.von = gd(KP, 'E7'); d.bis = gd(KP, 'G7');
    d.susM = gn(KP, 'E9'); d.susW = gn(KP, 'F9'); d.beitrag = gn(KP, 'E13'); d.eintritte = gs(KP, 'C41');
    const rd = (sh) => ({
      ein: RANGE(14, 21).map(r => ({ text: gs(sh, 'B' + r), zuschuss: gs(sh, 'C' + r), gruppe: gn(sh, 'D' + r), sus: gn(sh, 'E' + r), lk: gn(sh, 'F' + r) })).filter(x => x.text || x.gruppe != null || x.sus != null || x.lk != null),
      aus: RANGE(26, 40).map(r => ({ text: gs(sh, 'B' + r), art: gs(sh, 'C' + r), gruppe: gn(sh, 'D' + r), sus: gn(sh, 'E' + r), lk: gn(sh, 'F' + r) })).filter(x => x.text || x.art || x.gruppe != null || x.sus != null || x.lk != null)
    });
    const kp = rd(KP); d.einnahmen = kp.ein; d.ausgaben = kp.aus;
    const map = { G5: 'rrv', B7: 'praep', G9: 'raten', G12: 'alternativ', C23: 'fahrrad', G23: 'schwimmen', B25: 'land', E25: 'ausweis', B27: 'versKarte', E27: 'orga', B29: 'angebote', E29: 'anbieter', B31: 'befoerderung', E31: 'unterkunftName', B33: 'unterkunftArt', E33: 'stadtteil', B35: 'verpflegung', G35: 'ersteMahlzeit', G36: 'letzteMahlzeit', C38: 'handtuecher', G38: 'bettwaesche', C39: 'stadtfuehrung', G39: 'eintrittLeistung' };
    for (const [ref, key] of Object.entries(map)) d[key] = gs(AN, ref);
    if (!d.praep) d.praep = 'nach';
    d.rate1 = gn(AN, 'E15'); d.ziel1 = gd(AN, 'G15'); d.ziel2 = gd(AN, 'G18');
    // Personen aus Angaben (Anrede + Name), ergänzt um TN-Verw (Vorname, Geburtsdatum) und GenehmigungDR (Kennzeichen)
    const mk = (txt) => { const t = String(txt || '').trim(); if (!t) return null; const m = /^(Herr|Frau)\s+(.*)$/.exec(t); let nach = m ? m[2] : t, titel = ''; const tm = /^((?:Dr\.|Prof\.)\s*)+/.exec(nach); if (tm) { titel = tm[0].trim(); nach = nach.slice(tm[0].length).trim(); }
      let p = d.personen.find(q => q.nachname === nach && (q.anrede === (m ? m[1] : ''))); if (!p) { p = { id: uid(), anrede: m ? m[1] : '', titel, vorname: '', nachname: nach, kuerzel: '', geb: '', bp: false, keineAussetzung: false, trennungsgeld: false, rlsb: null, rkr: {} }; d.personen.push(p); } return p; };
    RANGE(0, 4).forEach(i => { const r = 42 + i, kl = gs(AN, 'A' + r), a = mk(gs(AN, 'B' + r)), b = mk(gs(AN, 'E' + r)); if (kl || a || b) d.gruppen.push({ klasse: kl, lk1: a ? a.id : '', lk2: b ? b.id : '' }); });
    const TV = 'TN-Verw';
    RANGE(6, 15).forEach(r => { const nn = gs(TV, 'C' + r); if (!nn) return; const ge = gs(TV, 'E' + r); let p = d.personen.find(q => q.nachname === nn);
      if (!p) { p = { id: uid(), anrede: ge === 'männlich' ? 'Herr' : ge === 'weiblich' ? 'Frau' : '', titel: '', vorname: '', nachname: nn, kuerzel: '', geb: '', bp: false, keineAussetzung: false, trennungsgeld: false, rlsb: null, rkr: {} }; d.personen.push(p); }
      p.vorname = gs(TV, 'D' + r) || p.vorname; p.geb = gd(TV, 'F' + r) || p.geb; if (!p.anrede) p.anrede = ge === 'männlich' ? 'Herr' : ge === 'weiblich' ? 'Frau' : ''; });
    const kpLk = gs(KP, 'C4'); if (kpLk && !d.personen.length) { const p = mk(kpLk); d.gruppen.push({ klasse: d.klassen, lk1: p.id, lk2: '' }); }
    const G = 'GenehmigungDR';
    d.sonstigeArt = gs(G, 'L9'); d.zeitBeginn = gt(G, 'E11'); d.ustdBeginn = gs(G, 'G11'); d.zeitEnde = gt(G, 'E12'); d.ustdEnde = gs(G, 'G12');
    d.gruppen.forEach((gr, i) => { const r = 22 + i, a = personById(d, gr.lk1), b = personById(d, gr.lk2);
      if (a) { a.keineAussetzung = !!gs(G, 'E' + r); a.bp = !!gs(G, 'F' + r); } if (b) { b.keineAussetzung = !!gs(G, 'M' + r); b.bp = !!gs(G, 'O' + r); } });
    const wk = gs(KP, 'G4'); if (wk && wk !== weitereKuerzel(d)) d.weitereLk = wk;
    const em = gn(KP, 'E10'), ew = gn(KP, 'F10'); if (d.personen.length && !em && !ew && (em === 0 || ew === 0)) d.lkZahlen = 'nein'; else if (em != null && em !== lkCount(d, 'männlich')) d.lkM = em; if (ew != null && ew !== lkCount(d, 'weiblich')) d.lkW = ew;
    d.frist1 = gd('Elternbrief1', 'C3');
    d.stichtag = gd(TV, 'G4'); d.rate3 = gn(TV, 'M7');
    const stornoRows = [];
    RANGE(19, 203).forEach(r => { const nn = gs(TV, 'C' + r), vn = gs(TV, 'D' + r); if (!nn && !vn) return;
      const c = (col) => book.cells[TV].get(col + r) || {};
      const x = { id: uid(), name: nn, vorname: vn, geschlecht: gs(TV, 'E' + r), klasse: gs(TV, 'F' + r), geb: gd(TV, 'G' + r), but: gs(TV, 'J' + r) === 'ja',
        e1: gn(TV, 'K' + r), e2: gn(TV, 'L' + r), e3: gn(TV, 'M' + r), teilnahme: gs(TV, 'O' + r), rueck: '', teilSpende: null, stornoRRV: null, stornoKosten: null };
      if (c('Q').f || c('Q').v != null && c('Q').v !== '') x.rueck = 'voll';
      else if (c('T').f || c('T').v != null && c('T').v !== '') x.rueck = 'spende';
      else if (c('S').v != null && c('S').v !== '') { x.rueck = 'teil'; x.teilSpende = gn(TV, 'S' + r); }
      d.schueler.push(x); if (x.teilnahme === 'Storno') stornoRows.push(x); });
    stornoRows.forEach((x, i) => { x.stornoRRV = gn('Storno', 'E' + (29 + i)); x.stornoKosten = gn('Storno', 'F' + (29 + i)); });
    // Abrechnung: nur übernehmen, was vom Kostenplan abweicht
    const AB = 'Abrechnung';
    const ak = { lk: gs(AB, 'C4'), weitere: gs(AB, 'G4'), klassen: gs(AB, 'C5'), art: gs(AB, 'C6'), ziel: gs(AB, 'G6'), von: gd(AB, 'E7'), bis: gd(AB, 'G7') };
    const kk = kopf(d), diff = {}; for (const key in ak) if (ak[key] && ak[key] !== kk[key]) diff[key] = ak[key];
    if (Object.keys(diff).length) d.abrKopf = diff;
    const ab = rd(AB); const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    if (ab.ein.length || ab.aus.length) { if (!same(ab.ein, d.einnahmen)) d.abrEinnahmen = ab.ein; if (!same(ab.aus, d.ausgaben)) d.abrAusgaben = ab.aus; }
    const am = gn(AB, 'E9'), aw = gn(AB, 'F9'), alm = gn(AB, 'E10'), alw = gn(AB, 'F10');
    if (am != null && am !== abrSus(d, 'männlich')) d.abrSusM = am; if (aw != null && aw !== abrSus(d, 'weiblich')) d.abrSusW = aw;
    if (alm != null && alm !== abrLk(d, 'männlich')) d.abrLkM = alm; if (alw != null && alw !== abrLk(d, 'weiblich')) d.abrLkW = alw;
    d.abrEintritte = gs(AB, 'C41'); if (d.abrEintritte === d.eintritte) d.abrEintritte = '';
    d.kontostand = gn(AB, 'C45');
    d.frist3 = gd('Elternbrief3', 'D3');
    const SA = 'Schlussabwicklung';
    const mi = gn(SA, 'F16'); if (mi != null && mi !== d.kontostand) d.mittel = mi;
    d.lkVollRueck = gn(SA, 'C17'); d.zahlungszielLk = gd(SA, 'P25');
    RANGE(27, 36).forEach(r => { const nm = gs(SA, 'B' + r); if (!nm) return; const p = d.personen.find(q => anredeName(q) === nm); if (p) p.rlsb = gn(SA, 'E' + r); });
    // RKR
    const R = 'RKR', n5 = gs(R, 'N5');
    if (n5) { const parts = n5.split(',').map(t => t.trim()); const p = d.personen.find(q => q.nachname === parts[0]) || verantwortlich(d);
      if (p) { d.rkrPerson = p.id; if (!p.vorname && parts[1]) p.vorname = parts[1];
        p.rkr = { amt: parts.slice(2).join(', '), email: gs(R, 'AE6'), anschrift: gs(R, 'A8'), tel: gs(R, 'AE8'),
          iban: IBAN_CELLS.map(c => gs(R, c + '11')).join(''), bic: BIC_CELLS.map(c => gs(R, c + '14')).join(''), bank: gs(R, 'G15') };
        if (p.rkr.iban === 'DE') p.rkr.iban = ''; p.trennungsgeld = !!gs(R, 'A46'); } }
    d.genehmigtAm = gd(R, 'N20'); d.grenzeHinOrt = gs(R, 'A39'); d.grenzeRueckOrt = gs(R, 'N39'); d.grenzeHinZeit = gs(R, 'A41'); d.grenzeRueckZeit = gs(R, 'N41');
    d.zuschussVon = gs(R, 'L44'); d.rkrOrtDatum = gs(R, 'A50'); d.verzicht = !!gs(R, 'A52'); d.altBerechnung = gs(R, 'AP53') || 'nein';
    return d;
  }

  // ---------- Rechnen mit den Formeln der Vorlage ----------
  function calc(book, d, extra) {
    // Raten zuerst ohne K7/L7 rechnen, dann einsetzen (TN-Verw K7/L7 = Angaben C21/G21)
    let edits = buildEdits(d, extra);
    const ov = new Map();
    const st = d.schueler.filter(x => x.teilnahme === 'Storno'), er = d.schueler.filter(x => x.teilnahme === 'Erstattung');
    const sum = x => (+x.e1 || 0) + (+x.e2 || 0) + (+x.e3 || 0);
    RANGE(0, 13).forEach(i => { const x = er[i]; ov.set('Storno!B' + (11 + i), x ? `${x.name}, ${x.vorname}` : (i ? null : '')); ov.set('Storno!D' + (11 + i), x ? sum(x) : (i ? null : '')); });
    RANGE(0, 15).forEach(i => { const x = st[i]; ov.set('Storno!B' + (29 + i), x ? `${x.name}, ${x.vorname}` : (i ? null : '')); ov.set('Storno!D' + (29 + i), x ? sum(x) : (i ? null : '')); });
    let ctx = FX.sheetCtx(book, edits, ov);
    const C21 = ctx.value('Angaben', 'C21'), G21 = ctx.value('Angaben', 'G21');
    const num = v => typeof v === 'number' ? v : '';
    edits = buildEdits(d, Object.assign({}, extra, { rates: { r1: num(C21), r2: num(G21) } }));
    ctx = FX.sheetCtx(book, edits, ov);
    return { v: ctx.value, edits, ov };
  }

  return { lkFrei, LISTS, KOSTENART_TEXT, blank, buildEdits, readState, calc, uid, anredeName, gender, aufsicht, alleLk, verantwortlich, personById, reisende, abrKopf, abrEin, abrAus, kopf };
})();
if (typeof module !== 'undefined') module.exports = MODEL;
