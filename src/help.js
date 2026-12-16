// ---------- Hilfe (Aufbau wie im Classroom-Manager: Kapitel links, Suche oben, Karten für „Neu“ und „Gut zu wissen“) ----------
const HELP = (() => {
  // „Neu“: [Titel, Text, Wo, Version] – neueste oben, bei jeder Version pflegen
  const C = [
    { id: 'neu', title: 'Neu', cards: true, news: true, items: [
      ['App-Symbol wie bei den anderen Apps', 'Das App-Symbol ist jetzt genauso aufgebaut wie bei Classroom-, Finanz- und Nachschreib-Manager (mit leichtem Schatten, ohne runden Zuschnitt). Damit Mac und Chrome das neue Symbol zeigen, die App in Chrome einmal deinstallieren und neu installieren.', 'App-Symbol', '0.25'],
      ['Backup wie im Nachschreib-Manager', 'Das Backup-Menü hat jetzt „Jetzt sichern“, „Wiederherstellen …“ und „Alle Backup-Optionen …“: Speicherort, automatische Sicherung in einen Ordner, Verschlüsselung mit Touch ID, Komplettsicherung, Speicher, Daten prüfen und Wiederherstellen rückgängig machen. Backups lassen sich auch einfach ins Fenster ziehen.', 'Backup oben rechts', '0.24'],
      ['App-Symbol: Haken ohne Ring', 'Der orange Haken-Knopf im App-Symbol hat keinen weißen Ring mehr, ist etwas kleiner und dunkler – wie bei allen Manager-Apps. Damit das Dock bzw. der Home-Bildschirm das neue Symbol zeigt, die App einmal entfernen und neu hinzufügen.', 'Dock · Home-Bildschirm', '0.23'],
      ['Warnung bei fehlenden Daten', 'Ist der Speicher der App plötzlich leer, obwohl hier schon Fahrten lagen (z. B. weil der Browser Website-Daten gelöscht hat), zeigt „Meine Fahrten“ oben „Daten fehlen“ mit einem Knopf zum Laden des Backups.', 'Meine Fahrten', '0.22'],
      ['Neues App-Symbol', 'Das App-Symbol hat jetzt denselben Stil wie Classroom-Manager und Nachschreib-Manager: blauer Verlauf, weißer Bus, oranger Haken-Knopf an derselben Stelle.', 'Dock · Home-Bildschirm', '0.21'],
      ['Eigener Speicherbereich', 'Der Fahrten-Manager hält alle Daten in seiner eigenen Datenbank und liest oder ändert nie Daten der anderen Apps unter derselben Adresse – auch Backup und Wiederherstellen fassen nur eigene Daten an. Außerdem bittet er den Browser, die Daten dauerhaft aufzubewahren.', 'Hilfe · Daten & Geräte', '0.20'],
      ['Längerer Fahrtname oben', 'Der Name der Fahrt in der Kopfzeile nutzt jetzt den ganzen freien Platz und wird erst gekürzt, wenn es wirklich eng wird. Beim Darüberfahren steht der volle Name.', 'Kopfzeile', '0.19'],
      ['Farbmenü wie in den anderen Apps', 'Das Menü hinter dem App-Symbol sieht jetzt aus wie im Finanz-Manager und Classroom-Manager: größere Vorschaubilder, Version und „Nach Updates suchen“ dezent unten – der Knopf bleibt immer rechts.', 'App-Symbol oben links', '0.18'],
      ['App weitergeben', 'In der Hilfe im Seitenmenü „Weitergeben“: Link zum Fahrten-Manager per AirDrop, Mail oder Nachricht an Kolleginnen und Kollegen schicken.', 'Hilfe · Weitergeben', '0.16'],
      ['Schülerliste schon bei der Teilnehmerzahl', 'Im Schritt „Teilnehmerzahl“ lassen sich die Klassenlisten direkt einlesen: Die Anzahl nach Geschlecht wird eingetragen, und alle Namen stehen schon in der Teilnehmerliste. Wer sich später nicht anmeldet, dort löschen und „Anzahl in den Kostenplan übernehmen“ tippen.', 'Planung · Teilnehmerzahl', '0.14'],
      ['Backup-Datei zeigt alles', 'Im Browser geöffnet zeigt die HTML-Backup-Datei jetzt je Fahrt Kennzahlen, Fortschritt, Eckdaten, Organisation, Begleitung, Kosten, die Teilnehmerliste mit Zahlungsstatus (mit Suche und Klassenfilter) und den Elternbrief.', 'Backup-Datei im Browser', '0.13'],
      ['Fahrt umbenennen', 'Stift neben dem Fahrtnamen in der Übersicht: eigener Name für die App; „Automatisch“ bildet ihn wieder aus Art, Ziel und Jahr.', 'Übersicht · Fahrt', '0.12'],
      ['Schülerlisten wie im Classroom-Manager', 'Die Klassen- und Kurslisten der Schule als PDF einlesen – mehrere Klassen auf einmal ankreuzen, Geschlecht aus der Liste (bei Kurslisten als Vorschlag aus dem Vornamen). Auch Excel-Listen und eingefügter Text gehen.', 'Anmeldung · Teilnehmerliste', '0.11'],
      ['Backup als HTML-Datei', 'Das Backup ist jetzt eine HTML-Datei wie im Classroom-Manager: Doppelklick zeigt im Browser alle Fahrten mit Beiträgen, Eingängen und Teilnehmerlisten; die Vorschau im Finder zeigt eine kurze Übersicht. Zum Wiederherstellen „Backup → Öffnen …“.', 'Backup oben rechts', '0.10'],
      ['Backup aller Fahrten', 'Neuer Knopf „Backup“ oben rechts: „Jetzt sichern“ speichert alle Fahrten in eine Datei, „Öffnen …“ lädt sie auf einem anderen Gerät wieder. Ein oranger Punkt erinnert, wenn das letzte Backup älter als eine Woche ist.', 'Backup oben rechts', '0.09'],
      ['iPhone-Ansicht', 'Auf dem iPhone stehen die Phasen als Leiste unten – wie im Classroom-Manager.', 'iPhone', '0.09'],
      ['Briefe nach Inhalt benannt', 'Bei Tagesexkursionen heißen die Schritte „Elternbrief Anmeldung“ und „Elternbrief Abrechnung“. Bleibt bei der Abrechnung nichts übrig, entfallen Brief und Rückmeldungen.', 'Tagesexkursion', '0.09'],
      ['Hilfe wie im Classroom-Manager', 'Kapitel links, Suche oben, „Neu“ und „Gut zu wissen“ als Karten. Die Hilfe öffnet passend zur gerade geöffneten Phase.', '? oben rechts', '0.08'],
      ['Tagesexkursion sichtbar', 'Neben dem Fahrtnamen steht ein grünes Schild „Tagesexkursion“, wenn der vereinfachte Ablauf aktiv ist.', 'Kopfzeile', '0.07'],
      ['Lehrkräfte fahren kostenlos mit', 'Neue Frage im Schritt „Teilnahmebeitrag“: Bei „Nein“ zählen die Lehrkräfte bei den Kosten nicht mit und verzichten auf die Reisekostenvergütung. Bei Tagesexkursionen vorausgewählt.', 'Planung · Teilnahmebeitrag', '0.06'],
      ['Design und Updates wie im Classroom-Manager', 'Kopfzeile, Segment-Reiter, Farbgestaltung (App-Symbol antippen) und der Update-Hinweis „Neue Version verfügbar“.', 'ganze App', '0.05'],
      ['Tagesexkursion', 'Bei einer Exkursion mit nur einem Datum zeigt der Assistent nur die nötigen Fragen: keine Raten, keine Versicherung, keine Unterkunft, kein Elternbrief 2.', 'Planung · Eckdaten', '0.03'],
      ['Storno und Spende getrennt', 'Für abgemeldete Schüler wird keine Rückzahlung oder Spende mehr eingetragen; bei unvollständiger Zahlung gibt es einen Hinweis.', 'Abrechnung · Rückmeldungen', '0.02'],
      ['Erste Version', 'Fahrten-Manager aus dem Schulfahrtentool: Assistent in vier Phasen, Rechnen mit den Formeln der Datei, Elternbriefe zum Kopieren, Export genau dieser Excel-Datei.', '', '0.01']] },
    { id: 'start', title: 'Erste Schritte', items: [
      ['Was macht die App?', 'Sie führt Schritt für Schritt durch eine Schulfahrt – von der Planung bis zur Abrechnung – und füllt dabei die Excel-Planungsdatei der Schule (Schulfahrtentool) aus. Statt 16 Tabellenblättern gibt es verständliche Fragen in der richtigen Reihenfolge.'],
      ['Fahrt anlegen', 'Unter „Meine Fahrten“ die Planungsdatei aus dem Fahrtenordner auf das Feld „Planungsdatei öffnen“ ziehen oder antippen. Auch eine schon (teilweise) ausgefüllte Datei kann geöffnet werden – alles, was drinsteht, wird übernommen.'],
      ['Vorlage merken', 'Wird eine leere Planungsdatei geöffnet, merkt sich die App sie als Vorlage. Danach lassen sich neue Fahrten auch ohne Datei anlegen („Neue Fahrt anlegen“).'],
      ['Übersicht', 'Zeigt, was als Nächstes zu tun ist, die wichtigsten Zahlen (Teilnehmende, Kosten pro Person, Puffer, Zahlungen) und den Stand der vier Phasen.'],
      ['Schritte und Häkchen', 'Links stehen die Schritte der Phase. Ein grüner Haken heißt: alles Nötige ist ausgefüllt oder als erledigt abgehakt; orange heißt: angefangen. Unter den Häkchen steht der passende Text aus der Checkliste der Datei.'],
      ['Excel speichern', 'Oben rechts. Liefert genau die geöffnete Datei zurück – ausgefüllt. Diese Datei im Fahrtenordner ablegen (die alte ersetzen).']] },
    { id: 'planung', title: 'Planung', items: [
      ['Eckdaten', 'Art, Ziel, Datum, Inland/Ausland und Klassen. Das Wort vor dem Ziel („nach“, „zur“ …) bestimmt, wie der Ort im Elternbrief erscheint.'],
      ['Begleitung', 'Personen mit Anrede, Vor- und Nachname und Kürzel anlegen und den Klassen zuordnen. Die erste Person der ersten Zeile ist die verantwortliche Lehrkraft. Nur zugeordnete Personen erscheinen im Antrag und in den Briefen.'],
      ['Kosten eintragen', 'Jede Ausgabe entweder als Betrag für die Gruppe oder als Betrag pro Schüler/in bzw. pro Lehrkraft. Die Art (Fk, Ü, Nk, RRV, Pauschalen) ist für die Reisekostenrechnung der Lehrkräfte wichtig; „Welche Art passt?“ erklärt sie.'],
      ['Zuschüsse', 'Zuschüsse von Schulträger, Gemeinde oder Förderverein bei den Einnahmen eintragen und „Zuschuss Dritter: ja“ wählen – z. B. wenn der Schulträger den Bus bezahlt.'],
      ['Teilnahmebeitrag', 'Die Datei teilt die Ausgaben (minus Zuschüsse) durch alle Teilnehmenden. Der Beitrag sollte 5 bis 15 € darüber liegen. Ein Fehlbetrag wird rot angezeigt.'],
      ['Lehrkräfte zahlen?', 'Regelfall: Ja, mit Zahlungsaussetzung – verrechnet über die Reisekostenrechnung. „Nein, kostenlos“: Die Lehrkräfte zählen bei den Kosten nicht mit und verzichten auf die Reisekostenvergütung. Bei Tagesfahrten mit kleinen Beträgen sinnvoll, bei Klassenfahrten nicht.'],
      ['Kostenplan einreichen', 'Excel speichern, mit allen Belegen im Fahrtenordner ablegen und per Mail zur Genehmigung schicken. Danach „Kostenplan ist genehmigt“ abhaken.']] },
    { id: 'anmeldung', title: 'Anmeldung & Zahlungen', items: [
      ['Reisedetails', 'Reiseunternehmen, Beförderung, Unterkunft, Verpflegung und enthaltene Leistungen. Daraus entstehen die Listen „enthalten“ und „nicht enthalten“ im Elternbrief.'],
      ['Zahlungsweise', 'Versicherung, Raten und Zahlungsziele. Die Datei schlägt die 1. Rate vor (mit Versicherung 40 %, sonst 60 %, auf 10 € aufgerundet). Zahlungsziele dürfen nicht auf ein Wochenende fallen.'],
      ['Elternbrief 1', 'Titel und Text mit „Kopieren“ übernehmen und in das IServ-Elternbriefmodul einfügen. Text prüfen, unter „Weitere Absender“ das Sekretariat eintragen, Rückmeldung „Zustimmen / Ablehnen“ wählen.'],
      ['Einverständniserklärung', '„Einverständniserklärung drucken“ erzeugt die zwei Seiten zum Austeilen – beidseitig drucken (lange Kante).'],
      ['Teilnehmerliste', '„Schülerliste importieren“ liest die Klassenlisten der Schule als PDF (wie im Classroom-Manager): alle betroffenen Klassen ankreuzen – Name, Vorname, Klasse und Geschlecht werden übernommen, die Anzahl wird mit der Fußzeile des PDF verglichen. Kurslisten der Oberstufe gehen auch; das Geschlecht wird dann aus dem Vornamen vorgeschlagen. Alternativ eine Excel-Datei oder eingefügter Text. Doppelte Namen werden übersprungen.'],
      ['Genehmigung & Dienstreise', 'Uhrzeiten und Unterrichtsstunden für den Antrag „GenehmigungDR“. Den Antrag aus der gespeicherten Excel-Datei drucken.'],
      ['Zahlungseingänge', 'Eingänge laut Kontoauszug eintragen. Der Betrag-Knopf neben dem Feld trägt die fällige Rate mit einem Tipp ein. Der Status zeigt „ok“, „zu wenig“ oder „zu viel“.'],
      ['Abmeldungen', '„Erstattung“: kommt so früh, dass keine Kosten entstehen. „Storno“: Es fallen Kosten an (abzüglich Versicherung und weiterer Kosten). Vorher mit der Fahrtenkoordination sprechen.']] },
    { id: 'abrechnung', title: 'Abrechnung', items: [
      ['Vor der Abrechnung', 'Rücksprache mit der Fahrtenkoordination halten und den Kontostand des Fahrtenkontos eintragen.'],
      ['Tatsächliche Kosten', '„Werte aus dem Kostenplan übernehmen“ und an die Rechnungen anpassen. Die App zeigt sofort Kosten pro Person und Rest- oder Fehlbetrag.'],
      ['Elternbrief 3', 'Je nach Ergebnis Rückzahlung/Spende oder Nachzahlung. Rückmeldefrist setzen, Text kopieren und über IServ verschicken.'],
      ['Rückmeldungen', 'Für jedes Kind Rückzahlung, Spende oder Teil-Spende festhalten. „Alle ohne Antwort: Spende“ und „BuT-Kinder: Rückzahlung“ helfen bei vielen Einträgen.'],
      ['Reisekosten (RKR)', 'Persönliche Angaben je Lehrkraft eintragen und für jede Lehrkraft eine eigene RKR-Datei speichern. Abgabe spätestens drei Monate nach der Fahrt (bei Zahlungsaussetzung).'],
      ['Abschluss', 'Erstattung der Landesschulbehörde je Lehrkraft eintragen; die App erzeugt die Mailtexte zur Verrechnung.']] },
    { id: 'tag', title: 'Tagesexkursion', items: [
      ['Wann gilt sie?', 'Wenn die Art „Exkursion“ ist und nur ein Datum eingetragen ist. Neben dem Fahrtnamen steht dann „Tagesexkursion“.'],
      ['Was ändert sich?', 'Keine Raten, keine Reiserücktrittsversicherung, Verpflegung „ohne“, keine Unterkunft, kein Elternbrief 2; die Lehrkräfte fahren standardmäßig kostenlos mit. Bei der Zahlungsweise bleibt nur das Zahlungsziel. Die Briefe heißen „Elternbrief Anmeldung“ und „Elternbrief Abrechnung“; geht die Abrechnung genau auf, entfallen der Abrechnungsbrief und die Rückmeldungen.'],
      ['Ausschalten', 'Unter „Eckdaten“ auf „Alle Fragen zeigen“ tippen.']] },
    { id: 'excel', title: 'Excel-Datei', items: [
      ['Was wird gespeichert?', 'Nur die Eingabezellen (die grünen Felder) der Originaldatei. Formeln, Blattschutz, Auswahllisten, Farben und Druckbereiche bleiben unverändert.'],
      ['Neu berechnen', 'Excel rechnet beim Öffnen alles neu. Die Vorschau im Finder oder auf dem iPad kann noch alte Zwischenwerte zeigen.'],
      ['Gleiche Ergebnisse wie Excel', 'Die App rechnet mit den Formeln aus der Datei selbst. Kosten, Raten, Briefe und Hinweise entsprechen deshalb genau Excel.'],
      ['In Excel geändert?', 'In der Übersicht „Excel-Datei neu einlesen“ wählen – die Angaben der App werden durch die der Datei ersetzt, die Häkchen bleiben.'],
      ['Hinweise aus der Excel-Datei', 'Die roten Meldungen der Datei (z. B. „1. Rate am Wochenende“) erscheinen beim passenden Schritt und in der Übersicht.']] },
    { id: 'daten', title: 'Daten & Geräte', items: [
      ['Wo liegen die Daten?', 'Nur auf diesem Gerät im Browser. Nichts wird ins Internet geschickt.'],
      ['Mehrere Fahrten', 'Jede geöffnete Datei wird eine eigene Fahrt unter „Meine Fahrten“ – mit eigener Excel-Datei und eigenem Fortschritt.'],
      ['Backup', '„Backup“ oben rechts → „Jetzt sichern“ speichert alle Fahrten (mit Excel-Dateien, Häkchen, Notizen und Vorlage) in eine HTML-Datei – im Browser geöffnet zeigt sie eine lesbare Übersicht. „Wiederherstellen …“ lädt ein Backup (oder die Datei einfach ins Fenster ziehen): Fahrten aus dem Backup werden hinzugefügt bzw. ersetzt, andere bleiben erhalten. Das lässt sich rückgängig machen.'],
      ['Alle Backup-Optionen', 'Speicherort (Downloads, jedes Mal fragen oder fester Ordner), automatische Sicherung in einen Ordner 30 Minuten nach der letzten Eingabe, Verschlüsselung mit Touch ID und Notfall-Passwort, Komplettsicherung für ein neues Gerät, Speicheranzeige, Daten prüfen und Fahrten von diesem Gerät löschen. Ordner und automatische Sicherung gibt es nur in Chrome bzw. Edge.'],
      ['Erinnerung', 'Ein oranger Punkt am Backup-Knopf erscheint, wenn seit 7 Tagen kein Backup gemacht wurde oder seitdem viele Änderungen dazugekommen sind.'],
      ['Gerät wechseln', 'Am einfachsten per Backup (z. B. über iCloud oder AirDrop). Eine einzelne Fahrt geht auch als „Sicherung (.fahrt)“ aus der Übersicht oder als Excel-Datei.'],
      ['Backup-Erinnerung', 'Ist das letzte Backup älter als eine Woche, zeigt der Knopf „Backup“ einen orangen Punkt.'],
      ['Eigener Speicherbereich', 'Alle Web-Apps unter togruber2024.github.io teilen sich eine Adresse. Der Fahrten-Manager speichert trotzdem nur in seiner eigenen Datenbank „fahrten-manager“ und fasst die Daten anderer Apps (Classroom-Manager, Finanz-Manager …) nie an – auch nicht beim Backup oder Wiederherstellen.'],
      ['Dauerhaft speichern', 'Die App bittet den Browser, die Daten dauerhaft aufzubewahren, damit sie bei knappem Speicher nicht automatisch gelöscht werden. Am sichersten ist die App auf dem Home-Bildschirm bzw. im Dock.'],
      ['Daten fehlen?', 'Merkt die App, dass ihr Speicher leer ist, obwohl hier schon Fahrten lagen, erscheint oben „Daten fehlen“. „Backup laden …“ holt alles zurück; „Ausblenden“, wenn die Fahrten absichtlich weg sind.'],
      ['Sicher ist sicher', 'Wichtige Stände zusätzlich als Excel im Fahrtenordner speichern. Werden die Website-Daten des Browsers gelöscht, sind auch die Fahrten weg.']] },
    { id: 'gut', title: 'Gut zu wissen', cards: true, items: [
      ['Farbgestaltung', 'Hell, Automatisch oder Dunkel und neun Farben – wie im Classroom-Manager.', 'App-Symbol oben links'],
      ['Nach Updates suchen', 'Zeigt die installierte Version und lädt eine neuere auf Wunsch sofort.', 'App-Symbol → unten'],
      ['Update-Hinweis', 'Bei einer neuen Version erscheint oben „Neue Version verfügbar“. Ungefragt wird nie neu geladen.', 'oben unter der Kopfzeile'],
      ['Fahrt umbenennen', 'Eigener Name für die Fahrt – die Excel-Datei behält ihren Namen.', 'Übersicht → Stift neben dem Namen'],
      ['Meine Fahrten', 'Zurück zur Liste aller Fahrten.', 'Kopfzeile → „Meine Fahrten“ oder App-Name'],
      ['Backup', 'Alle Fahrten in einer Datei sichern und auf einem anderen Gerät öffnen.', 'Backup oben rechts'],
      ['Briefe kopieren', 'Kopiert Titel oder Text in die Zwischenablage – fertig zum Einfügen in IServ.', 'Elternbrief → „Kopieren“'],
      ['Vorschlag übernehmen', 'Beim Teilnahmebeitrag schlägt die App einen Betrag mit Puffer vor.', 'Planung → Teilnahmebeitrag'],
      ['Fahrt löschen', 'Entfernt die Fahrt nur aus der App; die Excel-Datei im Fahrtenordner bleibt.', 'Meine Fahrten → Papierkorb'],
      ['Über den Fahrten-Manager', 'Erfunden von Torsten Gruber – für Kolleginnen und Kollegen, die das Schulfahrtentool einfacher ausfüllen möchten. Alle Daten bleiben auf dem Gerät.', '']] },
    { id: 'teilen', title: 'Weitergeben', share: true, items: [
      ['App weitergeben', 'Link zum Fahrten-Manager per AirDrop, Mail oder Nachricht an Kolleginnen und Kollegen schicken. Es wird nur der Link verschickt – keine Fahrten, keine Namen.']] },
  ];
  const APP_URL = /github\.io$/.test(location.hostname) ? location.origin + location.pathname.replace(/index\.html$/, '') : 'https://togruber2024.github.io/Fahrten-Manager/';
  const SHARE_TITLE = 'Fahrten-Manager', SHARE_TEXT = 'Der Fahrten-Manager hilft beim Ausfüllen des Schulfahrtentools (Kostenplan, Elternbriefe, Teilnehmerliste, Abrechnung) und speichert am Ende die fertige Excel-Datei. Läuft im Browser, alle Daten bleiben auf dem eigenen Gerät.';
  const MAIL_BODY = 'Hallo,\n\nfür die Planung von Klassenfahrten und Exkursionen gibt es den Fahrten-Manager:\n' + APP_URL + '\n\n' + SHARE_TEXT + '\n\nAuf iPhone/iPad: Link in Safari öffnen → Teilen → „Zum Home-Bildschirm“, dann funktioniert er wie eine App.\n\nViele Grüße';
  async function shareApp() {
    if (navigator.share) { try { await navigator.share({ title: SHARE_TITLE, text: SHARE_TEXT, url: APP_URL }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    mailApp();
  }
  function mailApp() { location.href = 'mailto:?subject=' + encodeURIComponent('Fahrten-Manager – Schulfahrten einfacher planen') + '&body=' + encodeURIComponent(MAIL_BODY); }
  async function copyApp() { try { await navigator.clipboard.writeText(APP_URL); toast('Link kopiert'); } catch (e) { prompt('Link zum Kopieren:', APP_URL); } }
  function shareHtml() {
    return `<h3>App weitergeben</h3><p class="help-cards-sub">Schick Kolleginnen und Kollegen den Link zum Fahrten-Manager. Verschickt wird nur der Link – keine Fahrten, keine Schülernamen.</p>
      <div class="help-sharebox"><div class="help-url">${esc(APP_URL)}</div>
      <div class="flex" style="margin-top:12px">${navigator.share ? '<button type="button" class="btn primary" data-share="sys">Teilen … (AirDrop, Nachrichten)</button>' : ''}<button type="button" class="btn${navigator.share ? '' : ' primary'}" data-share="mail">Per Mail schicken</button><button type="button" class="btn" data-share="copy">Link kopieren</button></div></div>
      <section><h4>Was die Kollegin oder der Kollege dann tut</h4><p>Link öffnen – fertig. Auf iPhone oder iPad in Safari „Teilen → Zum Home-Bildschirm“ wählen, dann startet der Fahrten-Manager wie eine App und funktioniert auch offline. Am Mac geht „Zum Dock hinzufügen“ (Safari) bzw. „Installieren“ (Chrome).</p></section>
      <section><h4>Eine Fahrt gemeinsam bearbeiten?</h4><p>Die Daten liegen auf jedem Gerät getrennt. Um eine Fahrt zu übergeben, die gespeicherte Excel-Datei weitergeben – die andere Person öffnet sie im Fahrten-Manager und macht dort weiter.</p></section>`;
  }
  const dlg = document.createElement('dialog'); dlg.className = 'fm-help'; dlg.setAttribute('aria-label', 'Hilfe');
  dlg.innerHTML = '<div class="help-head"><h2>Hilfe <small class="help-version"></small></h2><input type="search" class="help-search" placeholder="Suchen …" aria-label="Hilfe durchsuchen" autocomplete="off"><button type="button" class="help-x" aria-label="Schließen">✕</button></div><div class="help-body"><nav class="help-nav" aria-label="Kapitel"></nav><div class="help-content" tabindex="-1"></div></div>';
  document.body.append(dlg);
  const nav = dlg.querySelector('.help-nav'), content = dlg.querySelector('.help-content'), search = dlg.querySelector('.help-search');
  const vnum = v => { const m = /(\d+)\.(\d{1,2})/.exec(String(v || '')); return m ? +m[1] * 100 + +m[2] : 0; };
  const SEEN = 'fahrten-manager-help-news-seen';
  const newest = () => Math.max(0, ...C[0].items.map(it => vnum(it[3])));
  const unseen = () => newest() > (+lsGet(SEEN) || 0);
  let active = 'start';
  function renderNav() { nav.innerHTML = C.map(ch => `<button type="button" data-ch="${ch.id}"${ch.news && unseen() ? ' class="help-nav-new"' : ''} aria-current="${ch.id === active && !search.value.trim()}">${esc(ch.title)}</button>`).join(''); }
  function renderChapter(id) {
    active = id; const ch = C.find(c => c.id === id) || C[1];
    if (ch.news && unseen()) lsSet(SEEN, String(newest()));
    if (ch.share) { content.innerHTML = shareHtml(); content.scrollTop = 0; renderNav(); return; }
    content.innerHTML = ch.cards ? `<h3>${esc(ch.title)}</h3><p class="help-cards-sub">${ch.news ? 'Die neuesten Funktionen – die neueste steht oben.' : 'Kleine Helfer, die man leicht übersieht – mit dem Weg dorthin.'}</p><div class="help-cards">` +
      ch.items.slice(0, ch.news ? 10 : undefined).map(([h, t, w, n]) => `<div class="help-card"><h4>${n && ch.news ? `<span class="help-new">v${esc(n)}</span> ` : ''}${esc(h)}</h4><p>${esc(t)}</p>${w ? `<span class="help-where">${esc(w)}</span>` : ''}</div>`).join('') + '</div>'
      : `<h3>${esc(ch.title)}</h3>` + ch.items.map(([h, t]) => `<section><h4>${esc(h)}</h4><p>${esc(t)}</p></section>`).join('');
    content.scrollTop = 0; renderNav();
  }
  function renderSearch(q) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean), hits = [];
    for (const ch of C) for (const [h, t] of ch.items) { const hay = (h + ' ' + t).toLowerCase(); if (words.every(w => hay.includes(w))) hits.push([ch.title, h, t]); }
    const mark = s => { let o = esc(s); for (const w of words) o = o.replace(new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'), '<mark>$1</mark>'); return o; };
    content.innerHTML = `<h3>Suche: „${esc(q)}“</h3>` + (hits.length ? hits.map(([c, h, t]) => `<section><div class="help-chapter-tag">${esc(c)}</div><h4>${mark(h)}</h4><p>${mark(t)}</p></section>`).join('') : '<p class="help-empty">Nichts gefunden. Versuche ein anderes Wort.</p>');
    renderNav();
  }
  nav.onclick = e => { const b = e.target.closest('[data-ch]'); if (!b) return; search.value = ''; renderChapter(b.dataset.ch); };
  search.oninput = () => { const q = search.value.trim(); q ? renderSearch(q) : renderChapter(active); };
  dlg.querySelector('.help-x').onclick = () => dlg.close();
  content.addEventListener('click', e => { const b = e.target.closest('[data-share]'); if (!b) return; ({ sys: shareApp, mail: mailApp, copy: copyApp })[b.dataset.share](); });
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('keydown', e => { if (e.key !== 'Escape') return; e.preventDefault(); if (search.value) { search.value = ''; renderChapter(active); } else dlg.close(); });
  function open(chapter) {
    dlg.querySelector('.help-version').textContent = 'Version ' + verLabel(VERSION_FALLBACK); search.value = '';
    let first = !lsGet('fahrten-manager-help-seen'); lsSet('fahrten-manager-help-seen', '1');
    const ph = VIEW && VIEW.phase;
    renderChapter(typeof chapter === 'string' ? chapter : first ? 'start' : ph === 1 ? 'planung' : ph === 2 ? 'anmeldung' : ph === 4 ? 'abrechnung' : 'start');
    dlg.showModal(); content.focus();
  }
  return { open };
})();
$('#helpBtn').onclick = () => HELP.open();
$('#appVer').style.cursor = 'pointer'; $('#appVer').title = 'Was ist neu?';
$('#appVer').addEventListener('click', e => { e.stopPropagation(); HELP.open('neu'); });
